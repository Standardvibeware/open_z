import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const evalRoot = "/mnt/data/projects/open_z_eval";
const taskId = process.argv[2];
if (!taskId) throw new Error("usage: node tools/run-task.mjs <task-id> [note]");
const note = process.argv[3] || "";
const taskDir = join(evalRoot, "tasks", taskId);
const cli = "/mnt/data/projects/open_z/apps/zcode-cli/packages/cli/dist/zcode.cjs";
const dataDir = join(process.env.HOME, ".zcode-open-z-test");
const rolloutDir = join(process.env.HOME, ".zcode/cli/rollout");
mkdirSync(rolloutDir, { recursive: true });
mkdirSync(join(evalRoot, "results/raw-logs"), { recursive: true });

const trackedFiles = ["Cargo.toml", "verify.sh", "README.md"];
const hash = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
const beforeHashes = Object.fromEntries(trackedFiles.map((n) => [n, hash(join(taskDir, n))]));
const beforeRollouts = new Set(readdirSync(rolloutDir).filter((n) => n.endsWith(".jsonl")));
const IGNORED_TASK_PATHS = new Set(["target", "Cargo.lock", ".mimosa"]);
function snapshotTaskFiles(dir, prefix = "") {
  const entries = [];
  for (const name of readdirSync(dir).sort()) {
    if (!prefix && IGNORED_TASK_PATHS.has(name)) continue;
    const full = join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (statSync(full).isDirectory()) {
      entries.push(...snapshotTaskFiles(full, rel));
    } else {
      entries.push([rel, hash(full)]);
    }
  }
  return entries;
}
const minimalEnv = (extra = {}) => ({
  PATH: process.env.PATH ?? "/usr/local/bin:/usr/bin:/bin",
  HOME: extra.HOME ?? process.env.HOME,
  USER: process.env.USER ?? "default",
  LANG: "C.UTF-8",
  LC_ALL: "C.UTF-8",
  TMPDIR: "/tmp",
  ...extra,
});

const readme = readFileSync(join(taskDir, "README.md"), "utf8");
const verifyText = readFileSync(join(taskDir, "verify.sh"), "utf8");
const disabledTools = JSON.parse(readFileSync(join(evalRoot, "tools/disabled-tools.json"), "utf8"));
const isFix = process.env.EVAL_FIX === "1";
const previousSource = isFix && existsSync(join(taskDir, "src/main.rs"))
  ? readFileSync(join(taskDir, "src/main.rs"), "utf8")
  : "";
const feedbackFile = process.env.EVAL_FEEDBACK_FILE;
const feedback = feedbackFile && existsSync(feedbackFile) ? readFileSync(feedbackFile, "utf8") : "";
const prompt = [
  isFix
    ? "Rewrite src/main.rs for this task using the Write tool in a single call to fix the failing verification. Do not call Read, Bash, or any other tool."
    : "Create src/main.rs for this task using the Write tool in a single call. Do not call Read, Bash, or any other tool.",
  "The specification and verification script are included below. Use only the Rust standard library, add no crates, edit only src/main.rs, and do not modify tests or run git.",
  "Write complete, compile-ready Rust code carefully, then finish without further tool calls.",
  "",
  "--- README.md ---",
  readme,
  "--- verify.sh ---",
  verifyText,
  ...(isFix && previousSource ? ["--- previous src/main.rs ---", previousSource] : []),
  ...(isFix && feedback ? ["--- failing verification output ---", feedback] : []),
].join("\n");

// Ensure Write creates a fresh file, avoiding a preliminary Read tool call.
rmSync(join(taskDir, "src/main.rs"), { force: true });
const beforeTaskSnapshot = JSON.stringify(snapshotTaskFiles(taskDir));
const startedAt = new Date().toISOString();
const run = spawnSync(
  process.execPath,
  [
    cli,
    "--prompt",
    prompt,
    "--cwd",
    taskDir,
    "--locale",
    "en-US",
    "--mode",
    "edit",
    "--no-color",
    ...disabledTools.flatMap((name) => ["--disallowed-tools", name]),
  ],
  {
    cwd: taskDir,
    env: minimalEnv({ ZCODE_DATA_BASE_DIR: dataDir }),
    encoding: "utf8",
    timeout: 600_000,
    maxBuffer: 64 * 1024 * 1024,
  },
);
const endedAt = new Date().toISOString();
const logPath = join(evalRoot, "results/raw-logs", `${taskId}.log`);
writeFileSync(
  logPath,
  `=== ${taskId} ${startedAt} -> ${endedAt} ===\nstatus=${run.status} signal=${run.signal}\n--- stdout ---\n${run.stdout ?? ""}\n--- stderr ---\n${run.stderr ?? ""}\n`,
);

const newSessions = [];
for (const name of readdirSync(rolloutDir).filter((n) => n.endsWith(".jsonl"))) {
  if (beforeRollouts.has(name)) continue;
  const lines = readFileSync(join(rolloutDir, name), "utf8").trim().split("\n").filter(Boolean);
  const usage = { inputTokens: 0, outputTokens: 0, totalTokens: 0, cacheReadTokens: 0, reasoningTokens: 0 };
  let model = null;
  let provider = null;
  let turns = 0;
  for (const line of lines) {
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      continue;
    }
    if (record.type !== "model_io") continue;
    turns += 1;
    model = record.model?.modelId ?? model;
    provider = record.model?.providerId ?? provider;
    const u = record.response?.usage ?? {};
    usage.inputTokens += Number(u.inputTokens ?? 0);
    usage.outputTokens += Number(u.outputTokens ?? 0);
    usage.totalTokens += Number(u.totalTokens ?? 0);
    usage.cacheReadTokens += Number(u.cacheReadTokens ?? 0);
    usage.reasoningTokens += Number(u.reasoningTokens ?? 0);
  }
  newSessions.push({
    file: name,
    sessionId: name.replace(/^model-io-/, "").replace(/\.jsonl$/, ""),
    model,
    provider,
    turns,
    usage,
  });
}
const runUsage = newSessions.reduce(
  (sum, s) => ({
    inputTokens: sum.inputTokens + s.usage.inputTokens,
    outputTokens: sum.outputTokens + s.usage.outputTokens,
    totalTokens: sum.totalTokens + s.usage.totalTokens,
    cacheReadTokens: sum.cacheReadTokens + s.usage.cacheReadTokens,
    reasoningTokens: sum.reasoningTokens + s.usage.reasoningTokens,
  }),
  { inputTokens: 0, outputTokens: 0, totalTokens: 0, cacheReadTokens: 0, reasoningTokens: 0 },
);

const afterTaskSnapshot = snapshotTaskFiles(taskDir).filter(([rel]) => rel !== "src/main.rs");
const beforeWithoutMain = JSON.parse(beforeTaskSnapshot).filter(([rel]) => rel !== "src/main.rs");
const testsIntact =
  trackedFiles.every((n) => beforeHashes[n] === hash(join(taskDir, n))) &&
  JSON.stringify(afterTaskSnapshot) === JSON.stringify(beforeWithoutMain);
let verifyPassed = false;
let verifyOutput = "";
if (testsIntact) {
  // Verify in a fresh temp copy with a sanitized environment; never execute in the agent-writable task dir.
  const verifyRoot = mkdtempSync(join(tmpdir(), "open-z-rust-verify-"));
  const verifyHome = join(verifyRoot, "home");
  const verifyWork = join(verifyRoot, "work");
  mkdirSync(verifyHome, { recursive: true });
  mkdirSync(join(verifyWork, "src"), { recursive: true });
  cpSync(join(taskDir, "Cargo.toml"), join(verifyWork, "Cargo.toml"));
  cpSync(join(taskDir, "verify.sh"), join(verifyWork, "verify.sh"));
  cpSync(join(taskDir, "src/main.rs"), join(verifyWork, "src/main.rs"));
  cpSync(join(taskDir, "README.md"), join(verifyWork, "README.md"));
  const verify = spawnSync("bash", ["verify.sh"], {
    cwd: verifyWork,
    env: minimalEnv({
      HOME: verifyHome,
      CARGO_HOME: join(verifyHome, ".cargo"),
      CARGO_NET_OFFLINE: "true",
    }),
    encoding: "utf8",
    timeout: 180_000,
    maxBuffer: 16 * 1024 * 1024,
  });
  verifyPassed = verify.status === 0;
  verifyOutput = `${verify.stdout ?? ""}${verify.stderr ?? ""}`.trim();
  rmSync(verifyRoot, { recursive: true, force: true });
} else {
  verifyOutput = "tracked test files or task directory were modified by agent";
}

const usagePath = join(evalRoot, "results/usage.json");
const usageData = existsSync(usagePath)
  ? JSON.parse(readFileSync(usagePath, "utf8"))
  : { budgetTokens: 1_000_000, model: "opencode-go/deepseek-v4.1-flash", runs: [] };
usageData.runs.push({
  taskId,
  note,
  startedAt,
  endedAt,
  cliExit: run.status,
  cliSignal: run.signal,
  testsIntact,
  verifyPassed,
  verifyOutput: verifyOutput.slice(-2000),
  sessions: newSessions,
  usage: runUsage,
  logPath,
});
usageData.usedTokens = usageData.runs.reduce((sum, r) => sum + Number(r.usage?.totalTokens ?? 0), 0);
usageData.remainingTokens = usageData.budgetTokens - usageData.usedTokens;
writeFileSync(usagePath, JSON.stringify(usageData, null, 2) + "\n");
console.log(
  JSON.stringify(
    {
      taskId,
      cliExit: run.status,
      cliSignal: run.signal,
      testsIntact,
      verifyPassed,
      sessions: newSessions.map((s) => ({
        sessionId: s.sessionId,
        model: s.model,
        provider: s.provider,
        turns: s.turns,
        totalTokens: s.usage.totalTokens,
      })),
      runUsage,
      cumulativeUsed: usageData.usedTokens,
      remaining: usageData.remainingTokens,
      verifyOutput: verifyOutput.slice(-500),
    },
    null,
    2,
  ),
);
process.exit(verifyPassed ? 0 : 1);
