# open_z CHANGELOG

## 2026-12-14

- Synced fork from upstream ZCode v3.18.2 to **v4.2.0** (`9289fa31`; follow-ups `e3cbdf71`, `cd234842`, `a5ea18c1`), pushed to private `origin/main`.
  - Resolved 28 content conflicts + 235 total conflict paths; kept culled web/server/web-share/zcode-server-cli dirs deleted and removed upstream-new files in them.
  - Re-applied telemetry cull: dropped upstream conversation-telemetry modules/services/tests, ARMS/OTLP/deviceMid wiring, locale keys, desktopResourceTelemetry/desktopStabilityTelemetry; restored no-op shims for SessionPane/V4InteractionDialogs; added full no-op telemetry port writers in CLI shim.
  - Rebuilt provider configs (`config/provider/zcode-builtin.json`, `.test.json`) from upstream revision 53: stripped excluded vendor entries from all templates (including OpenCode Go/Zen), rebuilt OpenRouter Responses/Messages/Chat siblings with 71 curated members / 17 enabled, added 4 disabled Google Gemini rules, bumped revision to **54**; provider config test updated (71 members, revision 54). Bundled-authoritative + remote CDN refresh disabled retained.
  - Adopted upstream non-telemetry features: Google provider template, crash dialog/restart, preinstalled tools, plugin trust, executable-open guard, update deferral, MCP/catalog updates.
  - Engineering test reconciliation (`a5ea18c1`): removed culled-server assertions in keyring/dev-watch/e2e cleanup tests, restored replay fixture `packages/desktop/test/e2e/fixtures/upstream/conversation-session/conversation-session-background.json`, restored web-remote test import, hardened mise path test for `/usr/bin` node, exempted upstream pending browser fixture mock `/tmp` string, retired BG/TM specs in coverage audit (with-tests count 125), deleted orphan `packages/shared/vitest.config.ts` and upstream-new shared conversation-telemetry files/messageTelemetry test.
  - Verification: typecheck 0, lint 0 errors (556 warnings), full engineering 172 passed / 3 skipped (1095 tests), CLI build 0 (30,708,818 bytes), desktop build 0, isolated boot + renderer PASS, e2e smoke PASS on idle retry, OpenRouter DeepSeek CLI e2e OK, telemetry gates 0/0, architecture checks 0.
- Hardened issue monitor: fixed jq title regex to `[[:cntrl:]]` and fixture regression; JSON+angle-escape issue data boundary; README trust-boundary note; monitor spawned sessions pinned to `CLAUDE_MODEL` default `opencode-go/deepseek-v4.1-flash` (`c36784c8`, `3c51fe00`, `29c3150e`).
- Fixed provider/CLI regressions exposed by verification (`f0f8427e`): CLI `--prompt` crash from empty telemetry port cast; remote built-in provider refresh overwriting fork config (disabled remote refresh, added bundledAuthoritative).
- Cleanup pass partial (`14149f1b`): deleted 3 orphan files, stale ARMS patch test, stray `--version/` dir; removed desktop `e2e:telemetry:fields` script; committed boot verification tools under `tools/`; added fork banners to README/README.en; committed FORK.md charter and sync procedure.
- Added issue monitor with conservative English bug filter + dry-run default (`cafb05d3`, `fd4a3f25`); live dry-run 22 candidates, zero sessions spawned.
- Verified DeepSeek model config: `opencode-go/deepseek-v4.1-flash` accepted by OpenCode gateway, context 1,000,000, Claude Code `CLAUDE_CODE_MAX_CONTEXT_TOKENS=1000000`.

## Earlier history

- 2026-11-22 → 2026-12-11: Tasks 1–4 of fork plan completed (repo bootstrap, toolchain, surface cull, telemetry removal) — detailed in `.superpowers/sdd/2026-11-22-open-z-fork/progress.md`.
