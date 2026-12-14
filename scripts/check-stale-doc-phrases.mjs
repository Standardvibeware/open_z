#!/usr/bin/env node
// 规则改了以后，旧说法常留在别的文档里（同一条规则在多处复述）。这里登记已作废的说法，
// 在当前事实文档里出现即失败。历史计划与重构记录保留当时的写法，不检查。
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const SCAN_ROOTS = ["docs", "apps/zcode-cli/docs"];
const EXCLUDED_PREFIXES = [
  "docs/plans/",
  "docs/v4-refactor/",
  "docs/superpowers/plans/2026-11-22-open-z-fork.md",
  "docs/superpowers/specs/2026-11-22-open-z-fork-design.md",
];

const STALE_PHRASES = [
  {
    pattern: /[「“](?:与文件一起重置|对话\s*\+\s*文件重置)[」”]\s*按钮/,
    rule: "编辑态的文件回退是选项，发送才提交（ui/composer-edit-mode.md）；协议模式名不是按钮名",
  },
  {
    pattern: /drain (exactly|at most) one guide|one guided drain|最多一条进入同一 turn/i,
    rule: "同一边界一次取出全部已等待的 guide（turn-steering.md「Drain 边界」）",
  },
  {
    pattern: /triggerInputId/,
    rule: "工作段按 guided user 的 triggerEntityId 切分",
  },
  {
    pattern: /hook additional context 拼/i,
    rule: "工具 Hook 文本是批次后的 tool_hook_context 附件，不拼进 tool result（hooks.md「聚合规则」）",
  },
];

// FORK(open_z): docs that still describe removed upstream surfaces/telemetry APIs are
// marked with this notice; new or unmarked current docs must not reference them.
const CULLED_SURFACE_MARKER = "FORK(open_z) culled-surface notice";
const CULLED_SURFACE_PHRASES = [
  {
    pattern: /packages\/(?:web|server|web-share|zcode-server-cli)\b/,
    rule: "these upstream packages were culled from the fork; mark historical docs with the fork notice",
  },
  {
    pattern: /@zcode\/(?:web|server|web-share|zcode-server-cli)\b/,
    rule: "these upstream packages were culled from the fork",
  },
  {
    pattern: /\bpnpm dev:web\b|\bpnpm build:zcode\b/,
    rule: "web dev and aggregate build:zcode scripts do not exist in this fork",
  },
  {
    pattern: /reportArmsCustomEvent|syncTelemetryContext|reportRendererHeapSample|RemoteWorkspaceConnectTrigger|ZCODE_TELEMETRY_DEVICE_MID/,
    rule: "telemetry runtime and ARMS reporting were removed from this fork",
  },
  {
    pattern: /scripts\/audit-telemetry-fields\.mjs|e2e:telemetry:fields/,
    rule: "telemetry audit tooling was removed from this fork",
  },
];

async function listMarkdownFiles(dir) {
  const entries = await readdir(join(REPO_ROOT, dir), { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) => {
      const path = `${dir}/${entry.name}`;
      if (EXCLUDED_PREFIXES.some((prefix) => `${path}/`.startsWith(prefix))) return [];
      if (entry.isDirectory()) return listMarkdownFiles(path);
      return entry.name.endsWith(".md") ? [path] : [];
    }),
  );
  return nested.flat();
}

const files = (await Promise.all(SCAN_ROOTS.map(listMarkdownFiles))).flat();
const findings = [];
for (const file of files) {
  const raw = await readFile(join(REPO_ROOT, file), "utf8");
  const historicalCulledSurfaceDoc = raw.includes(CULLED_SURFACE_MARKER);
  const lines = raw.split("\n");
  lines.forEach((line, index) => {
    for (const { pattern, rule } of STALE_PHRASES) {
      if (pattern.test(line)) findings.push(`${file}:${index + 1}: ${line.trim()}\n  -> ${rule}`);
    }
    if (!historicalCulledSurfaceDoc) {
      for (const { pattern, rule } of CULLED_SURFACE_PHRASES) {
        if (pattern.test(line)) findings.push(`${file}:${index + 1}: ${line.trim()}\n  -> ${rule}`);
      }
    }
  });
}

if (findings.length > 0) {
  console.error(`Stale doc phrases found (${findings.length}):\n${findings.join("\n")}`);
  process.exit(1);
}
console.log(`No stale doc phrases in ${files.length} files.`);
