#!/usr/bin/env node
// FORK(open_z): pre-push desktop boot gate. Launches the isolated dev desktop on
// Xvfb via tools/dev-boot-isolated.sh, verifies the renderer mounted with zero
// module/console/network errors, then stops every process of that boot.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const bootScript = resolve(repoRoot, "tools/dev-boot-isolated.sh");
const rendererCheck = resolve(repoRoot, "tools/renderer-load-check.mjs");

if (process.platform !== "linux") {
  console.log(
    `[verify:desktop] boot gate requires the Linux Xvfb desktop harness; skipped on ${process.platform}`,
  );
  process.exit(0);
}

const hasXvfb = spawnSync("sh", ["-c", "command -v xvfb-run"], { stdio: "ignore" });
if (hasXvfb.status !== 0) {
  console.error("[verify:desktop] xvfb-run is required for the isolated desktop boot gate");
  process.exit(1);
}

function run(command, args, timeout) {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    encoding: "utf8",
    timeout,
    env: { ...process.env, OPENZ_REPO_ROOT: repoRoot },
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) {
    console.error(`[verify:desktop] ${command} failed: ${result.error.message}`);
  }
  return result.status ?? 1;
}

let exitCode = 1;
try {
  let status = run("bash", [bootScript, "start"], 60_000);
  if (status !== 0) throw new Error(`dev boot start failed (${status})`);
  status = run("bash", [bootScript, "wait", "480"], 520_000);
  if (status !== 0) throw new Error(`dev boot wait failed (${status})`);
  exitCode = run(
    process.execPath,
    [rendererCheck, "--url-substr", "5174", "--timeout", "240000"],
    260_000,
  );
  if (exitCode !== 0) console.error(`[verify:desktop] renderer load check failed (${exitCode})`);
} catch (error) {
  console.error(`[verify:desktop] ${error instanceof Error ? error.message : String(error)}`);
  exitCode = 1;
} finally {
  run("bash", [bootScript, "stop"], 60_000);
}
process.exit(exitCode);
