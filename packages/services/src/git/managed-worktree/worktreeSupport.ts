// 受管 worktree adapter 的通用辅助：porcelain 解析、只区分 ENOENT 的存在性判断、有界并发。
import { realpath, stat } from "node:fs/promises";

export interface PorcelainWorktree {
  path: string;
  head: string | null;
  branchName: string | null;
  prunable: boolean;
  bare: boolean;
}

export function errnoCode(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException | null)?.code;
}

export async function pathExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** 只有 ENOENT 才算不存在；权限等其他错误按未知处理，避免把读不到的目录当作已删除。 */
export async function existence(path: string): Promise<"exists" | "missing" | "unknown"> {
  try {
    await stat(path);
    return "exists";
  } catch (error) {
    return errnoCode(error) === "ENOENT" ? "missing" : "unknown";
  }
}

export async function mapWithLimit<T, R>(
  items: readonly T[],
  limit: number,
  map: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = Array.from({ length: items.length });
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await map(items[index]!, index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export async function realpathOr(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch {
    return path;
  }
}

function parseWorktreeListPorcelainFields(fields: readonly string[]): PorcelainWorktree[] {
  const records: PorcelainWorktree[] = [];
  let current: PorcelainWorktree | null = null;
  for (const field of fields) {
    if (field === "") {
      if (current) records.push(current);
      current = null;
      continue;
    }
    const spaceIndex = field.indexOf(" ");
    const key = spaceIndex < 0 ? field : field.slice(0, spaceIndex);
    const value = spaceIndex < 0 ? "" : field.slice(spaceIndex + 1);
    if (key === "worktree") {
      if (current) records.push(current);
      current = { path: value, head: null, branchName: null, prunable: false, bare: false };
      continue;
    }
    if (!current) continue;
    if (key === "HEAD") current.head = value || null;
    else if (key === "branch") current.branchName = value.replace(/^refs\/heads\//, "");
    else if (key === "prunable") current.prunable = true;
    else if (key === "bare") current.bare = true;
  }
  if (current) records.push(current);
  return records;
}

/** 解析 `git worktree list --porcelain -z`：字段以 NUL 分隔，记录之间多一个空字段。 */
export function parseWorktreeListPorcelain(output: string): PorcelainWorktree[] {
  return parseWorktreeListPorcelainFields(output.split("\0"));
}

/**
 * 解析不带 `-z` 的 `git worktree list --porcelain`。修复原因：Git < 2.36 不支持 `worktree list -z`
 * （unknown switch `z`），只能按行解析；路径中的换行符无法表达，其余字段语义与 `-z` 相同。
 */
export function parseWorktreeListPorcelainLines(output: string): PorcelainWorktree[] {
  return parseWorktreeListPorcelainFields(output.split(/\r?\n/));
}

export async function readWorktreeListPorcelain(
  run: (args: string[]) => Promise<{ exitCode: number | null; stdout: string }>,
): Promise<PorcelainWorktree[] | null> {
  const zResult = await run(["worktree", "list", "--porcelain", "-z"]);
  if (zResult.exitCode === 0) return parseWorktreeListPorcelain(zResult.stdout);
  const legacy = await run(["worktree", "list", "--porcelain"]);
  return legacy.exitCode === 0 ? parseWorktreeListPorcelainLines(legacy.stdout) : null;
}
