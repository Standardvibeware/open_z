// Modified by the Open Z Code fork (open_z) from upstream ZCode on 2026-12-14; see FORK.md.
import { describe, expect, it } from "vitest";
import { delimiter, dirname, join, resolve } from "node:path";

import { withPinnedNodePath } from "../../../scripts/mise-toolchain-env.mjs";

describe("mise toolchain child environment", () => {
  it("puts the launcher Node directory first without duplicating it", () => {
    const nodeDirectory = resolve("fake-node-bin");
    const nodeExecutablePath = join(nodeDirectory, "node");
    const homebrewBin = resolve("homebrew-bin");
    const usrBin = resolve("usr-bin");
    const originalPath = [homebrewBin, nodeDirectory, usrBin, nodeDirectory].join(delimiter);

    const result = withPinnedNodePath({ PATH: originalPath, KEEP_ME: "yes" }, nodeExecutablePath);

    expect(result.PATH?.split(delimiter)).toEqual([nodeDirectory, homebrewBin, usrBin]);
    expect(result.KEEP_ME).toBe("yes");
  });

  it("preserves Windows Path casing so pnpm.cmd remains discoverable", () => {
    const nodeDirectory = dirname(process.execPath);
    const originalPath = ["C:/tools/pnpm", nodeDirectory, "C:/Windows/System32"].join(delimiter);

    const result = withPinnedNodePath({ Path: originalPath, KEEP_ME: "yes" }, process.execPath);

    // 修复原因：Windows 盘符包含 `:`，用 macOS/Linux 宿主分隔符拆分会先破坏模拟的 Windows 路径。
    expect(result.Path).toBe(
      [nodeDirectory, "C:/tools/pnpm", "C:/Windows/System32"].join(delimiter),
    );
    expect(result.PATH).toBeUndefined();
  });
});
