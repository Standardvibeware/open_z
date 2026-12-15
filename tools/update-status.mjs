import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = "/mnt/data/projects/open_z_eval";
const usage = JSON.parse(readFileSync(join(root, "results/usage.json"), "utf8"));
const tasks = [
  "01-hello",
  "02-echo",
  "03-cat",
  "04-wc",
  "05-head",
  "06-factor",
  "07-sort",
  "08-calculator",
  "09-tr",
  "10-checkers",
];
const latest = new Map();
for (const run of usage.runs) {
  if (!tasks.includes(run.taskId)) continue;
  latest.set(run.taskId, run);
}
const lines = [
  "# Open Z Code Rust port evaluation status",
  "",
  "Model: `opencode-go/deepseek-v4.1-flash` via Open Z Code CLI",
  `Budget cap: ${usage.budgetTokens.toLocaleString("en-US")} tokens`,
  `Tokens used: ${usage.usedTokens.toLocaleString("en-US")}`,
  `Remaining: ${usage.remainingTokens.toLocaleString("en-US")}`,
  "",
  "## Tasks",
  "",
  "| # | Task | Status | Turns | Tokens | Notes |",
  "| --- | --- | --- | --- | --- | --- |",
];
for (const taskId of tasks) {
  const run = latest.get(taskId);
  const label = taskId.replace(/^\d+-/, "");
  if (!run) {
    lines.push(`| ${taskId.slice(0, 2)} | ${label} | pending | - | - | |`);
    continue;
  }
  const turns = (run.sessions ?? []).reduce((sum, s) => sum + Number(s.turns ?? 0), 0);
  const tokens = Number(run.usage?.totalTokens ?? 0);
  const status = run.verifyPassed ? "PASS" : "FAIL";
  const note = run.verifyPassed
    ? `${run.note || "verified"}`
    : `${run.note || "failed"}: ${String(run.verifyOutput ?? "").slice(0, 120).replace(/\n/g, " ")}`;
  lines.push(
    `| ${taskId.slice(0, 2)} | ${label} | ${status} | ${turns} | ${tokens.toLocaleString("en-US")} | ${note} |`,
  );
}
lines.push(
  "",
  "## Provider credential tests",
  "",
  "See [providers.md](providers.md): OpenRouter all 3 protocol templates PASS; z.ai paths reach provider but account quota/balance returns HTTP 429; 1min.ai custom OpenAI-compatible endpoint PASS with <=23 core tools (fails at 400 with 159 tools due 128-item array limit).",
  "",
);
writeFileSync(join(root, "results/status.md"), lines.join("\n"));
console.log("status updated");
