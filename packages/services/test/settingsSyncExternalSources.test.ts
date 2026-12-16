import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createSettingsSyncService } from "../src/settings-sync/settingsSyncService.js";

const originalHome = process.env.HOME;
const roots: string[] = [];

afterEach(async () => {
  process.env.HOME = originalHome;
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function createRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "settings-sync-sources-"));
  roots.push(root);
  process.env.HOME = root;
  return root;
}

function createService() {
  return createSettingsSyncService({
    settingService: {
      get: async () => ({}) as never,
      update: async () => ({}) as never,
    },
  });
}

describe("settings-sync external source discovery", () => {
  it("discovers legacy ZCode and shared .agents skills plus commands", async () => {
    const root = await createRoot();
    await mkdir(join(root, ".claude", "skills", "claude-skill"), { recursive: true });
    await mkdir(join(root, ".zcode", "skills", "legacy-skill"), { recursive: true });
    await mkdir(join(root, ".agents", "skills", "shared-skill"), { recursive: true });
    await mkdir(join(root, ".zcode", "commands"), { recursive: true });
    await writeFile(
      join(root, ".claude", "skills", "claude-skill", "SKILL.md"),
      "---\nname: claude-skill\ndescription: test\n---\n",
    );
    await writeFile(
      join(root, ".zcode", "skills", "legacy-skill", "SKILL.md"),
      "---\nname: legacy-skill\ndescription: test\n---\n",
    );
    await writeFile(
      join(root, ".agents", "skills", "shared-skill", "SKILL.md"),
      "---\nname: shared-skill\ndescription: test\n---\n",
    );
    await writeFile(join(root, ".zcode", "commands", "legacy-command.md"), "Legacy command\n");

    const service = createService();
    const skills = await service.detect({
      categories: ["skills"],
      intent: "manualImport",
    });
    const skillNames = new Map(
      skills.agents.map((agent) => [
        agent.agent,
        agent.categories[0]?.sourceRoots?.flatMap((sourceRoot) =>
          (sourceRoot.skills ?? []).map((skill) => skill.name),
        ),
      ]),
    );
    expect(skillNames.get("claudeCode")).toEqual(["claude-skill"]);
    expect(skillNames.get("zcode")).toEqual(["legacy-skill"]);
    expect(skillNames.get("agents")).toEqual(["shared-skill"]);

    const commands = await service.detect({
      categories: ["commands"],
      intent: "manualImport",
    });
    const zcodeAgent = commands.agents.find((agent) => agent.agent === "zcode");
    expect(
      zcodeAgent?.categories[0]?.sourceRoots?.flatMap((sourceRoot) =>
        (sourceRoot.commands ?? []).map((command) => command.name),
      ),
    ).toEqual(["/legacy-command"]);
  });

  it("discovers Claude Code global .claude.json MCP servers and legacy ZCode config servers", async () => {
    const root = await createRoot();
    await writeFile(
      join(root, ".claude.json"),
      JSON.stringify({
        mcpServers: {
          "claude-http": { type: "http", url: "https://example.invalid/mcp" },
          "claude-stdio": { type: "stdio", command: "echo" },
        },
      }),
    );
    await mkdir(join(root, ".zcode", "cli"), { recursive: true });
    await writeFile(
      join(root, ".zcode", "cli", "config.json"),
      JSON.stringify({
        mcp: {
          servers: {
            "zcode-legacy": { type: "http", url: "https://example.invalid/legacy" },
          },
        },
      }),
    );

    const service = createService();
    const discovery = await service.detect({
      categories: ["mcpServers"],
      intent: "manualImport",
    });
    const byAgent = new Map(
      discovery.agents.map((agent) => [
        agent.agent,
        agent.categories[0]?.sourceRoots?.flatMap((sourceRoot) =>
          (sourceRoot.mcpServers ?? []).map((server) => server.name),
        ),
      ]),
    );
    expect(byAgent.get("claudeCode")).toEqual(["claude-http", "claude-stdio"]);
    expect(byAgent.get("zcode")).toEqual(["zcode-legacy"]);
  });
});
