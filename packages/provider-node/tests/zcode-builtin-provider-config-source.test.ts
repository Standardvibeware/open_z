import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const watchMock = vi.hoisted(() => ({ calls: 0 }));

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    watch: () => {
      watchMock.calls += 1;
      throw Object.assign(new Error("ENOSPC: System limit for number of file watchers reached"), {
        code: "ENOSPC",
      });
    },
  };
});

import { NodeZCodeBuiltinProviderConfigSource } from "../src/zcode-builtin-provider-config-source.js";

const EMPTY_RELEASE =
  '{"schemaVersion":1,"revision":1,"config":{"providerConfigRules":{"templateRules":[],"providerRules":[]},"modelConfigRules":{"modelRules":[],"modelApiRules":[],"providerSiteRules":[],"templateModelRules":[],"builtinProviderModelRules":[]}}}';

const directories: string[] = [];
afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("NodeZCodeBuiltinProviderConfigSource", () => {
  it("materializes the active cache even when fs.watch fails with ENOSPC", async () => {
    const root = await mkdtemp(join(tmpdir(), "zcode-builtin-watch-failure-"));
    directories.push(root);
    const bundledFilePath = join(root, "bundled.json");
    const activeFilePath = join(root, "active", "zcode-builtin.json");
    await mkdir(join(root, "active"), { recursive: true });
    await writeFile(bundledFilePath, EMPTY_RELEASE);

    const source = new NodeZCodeBuiltinProviderConfigSource({
      bundledFilePath,
      activeFilePath,
      watch: true,
      bundledAuthoritative: true,
    });
    try {
      const snapshot = await source.read();
      expect(watchMock.calls).toBeGreaterThan(0);
      expect(snapshot.revision).toContain("zcode-builtin:1:");
      const materialized = JSON.parse(await readFile(activeFilePath, "utf8")) as {
        revision: number;
      };
      expect(materialized.revision).toBe(1);
    } finally {
      source.dispose();
    }
  });
});
