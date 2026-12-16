// Modified by the Open Z Code fork (open_z) from upstream ZCode on 2026-12-15; see FORK.md.
import { homedir } from "node:os";
import { join } from "node:path";
import { OPEN_Z_DATA_DIR_NAME } from "@zcode/shared";

export function getDefaultSessionDbPath(): string {
  return join(homedir(), OPEN_Z_DATA_DIR_NAME, "cli", "db", "db.sqlite");
}
