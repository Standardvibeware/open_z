# open_z — fork charter

This is a private fork of [zai-org/ZCode](https://github.com/zai-org/ZCode).

- **Upstream:** https://github.com/zai-org/ZCode
- **Baseline tag:** `fork-baseline` (upstream `v3.18.2`)
- **License:** Apache-2.0 — see [LICENSE](LICENSE). This fork retains upstream's Apache-2.0 license and attribution. Modifications to the upstream codebase are recorded below.

**This is a private fork; modifications are listed below.**

Sections to be filled in by later tasks:

## Culled

(remove surfaces: web, server, web-share, remote-control, zcode-server-cli)

## Telemetry

(deleted telemetry modules and call sites)

## OpenRouter

(expanded OpenRouter provider: API types, live catalog sync, default-provider behavior)

## Plugins

Audited after the web/server/remote-control and telemetry removals. The three inventories below cover every in-repo plugin package, every official built-in seed definition, and the eight stock-cache plugins that are not built in. `keep` means no Task 3/4 surface is required; `port` would mean a shim is needed; `drop` would mean a culled surface is required. No plugin was disabled or removed.

### In-repo packages

Static scans covered each package and the office/CUA runtimes for `@zcode/server`, `@zcode/web`, web-share, remote-control, `@zcode/telemetry`, ARMS, OTLP, deviceMid, and OpenTelemetry references.

| Name | Classification | Reason and evidence |
| --- | --- | --- |
| android-emulator | keep | `apps/zcode-cli/packages/android-emulator-plugin/package.json`: only MCP server and Zod runtime dependencies; no culled references. |
| browser-use | keep | `apps/zcode-cli/packages/browser-use-plugin/package.json`: workspace dependencies are the retained contracts/core/node-repl-host/shared packages. |
| computer-use | keep | `apps/zcode-cli/packages/zcode-cua-plugin/package.json` and `packages/zcode-cua/package.json`: retained CUA runtime; no culled references. |
| design | keep | `apps/zcode-cli/packages/design-plugin/package.json`: content-only. Telemetry mentions in bundled design resources are optional external `gstack` instructions, not imports of the deleted host telemetry. |
| documents | keep | `apps/zcode-cli/packages/documents-plugin/package.json` and `apps/zcode-cli/packages/office-runtime/package.json`: local office viewer runtime; no culled references. |
| image-search | keep | `apps/zcode-cli/packages/image-search-plugin/package.json` and `.mcp.json`: dependency-free MCP declaration; no culled references. |
| ios-simulator | keep | `apps/zcode-cli/packages/ios-simulator-plugin/package.json`: only MCP server and Zod runtime dependencies. |
| node-repl-host | keep | `apps/zcode-cli/packages/node-repl-host/package.json`: retained contracts/core/shared/CUA workspace dependencies; no culled references. |
| pdf | keep | `apps/zcode-cli/packages/pdf-plugin/package.json` and `apps/zcode-cli/packages/office-runtime/package.json`: local office viewer runtime; no culled references. |
| plugin-creator | keep | `apps/zcode-cli/packages/plugin-creator-plugin/package.json`: content-only local development workflows; no culled references. |
| presentations | keep | `apps/zcode-cli/packages/presentations-plugin/package.json` and `apps/zcode-cli/packages/office-runtime/package.json`: local office viewer runtime; no culled references. |
| restore-legacy-sessions | keep | `apps/zcode-cli/packages/restore-legacy-sessions-plugin/package.json`: local session-restoration content; no culled references. |
| skill-creator | keep | `apps/zcode-cli/packages/skill-creator-plugin/package.json`: content-only; no culled references. |
| spreadsheets | keep | `apps/zcode-cli/packages/spreadsheets-plugin/package.json` and `apps/zcode-cli/packages/office-runtime/package.json`: local office viewer runtime; no culled references. |
| superpowers | keep | `apps/zcode-cli/packages/superpowers-plugin/package.json`: content-only workflow package; it is not an official seed definition and needs no default change. |
| visualize | keep | `apps/zcode-cli/packages/visualize-plugin/package.json`: self-contained content/assets; no culled references. |
| zcode-guide | keep | `apps/zcode-cli/packages/zcode-guide-plugin/package.json`: content-only configuration guide; no culled references. |
| zcode-site | keep | `apps/zcode-cli/packages/zcode-site-plugin/package.json`: plugin-local MCP/UI and retained shared package, not `@zcode/server`. The package/manifest are 0.5.1 while the seed definition remains 0.5.0; this pre-existing skew is recorded below, not changed by the cull. |

### Official built-in seed definitions

`apps/zcode-cli/packages/bootstrap/src/app/official-plugin-definitions.ts` declares 17 definitions, and `bundled-plugins.ts` seeds them from the retained packages above. Defaults below are the declared first-run behavior, not changes made by this audit.

| Name | Classification | Reason and evidence |
| --- | --- | --- |
| visualize | keep | Definition lines 129–173; default off; all required assets are package-local. |
| node-repl-host | keep | Definition lines 174–193; default on; required asset is its own `dist/mcp/server.js`. |
| android-emulator | keep | Definition lines 194–213; default off; package-local MCP runtime. |
| browser-use | keep | Definition lines 214–240; default on; package-local browser assets plus retained node-repl host. |
| documents | keep | Definition lines 241–280; default on; required assets are its skill and local office viewer. |
| pdf | keep | Definition lines 241–280; default on; required assets are its skill and local office viewer. |
| presentations | keep | Definition lines 241–280; default on; required assets are its skill and local office viewer. |
| spreadsheets | keep | Definition lines 241–280; default on; required assets are its skill and local office viewer. |
| image-search | keep | Definition lines 281–300; default on; only required seed asset is `.mcp.json`. |
| ios-simulator | keep | Definition lines 301–320; default off; package-local MCP runtime. |
| restore-legacy-sessions | keep | Definition lines 321–340; default off; local restoration content. |
| plugin-creator | keep | Definition lines 341–371; default on; required assets are local creator skills/scripts. |
| skill-creator | keep | Definition lines 372–390; default on; package-local skill content. |
| zcode-guide | keep | Definition lines 391–421; default on; required asset is the local configuration-guide skill. |
| design | keep | Definition lines 422–448; default off; required assets are package-local design content/hooks. |
| computer-use | keep | Definition lines 449–488; default off; retained CUA and node-repl runtime, with package-local required assets. |
| zcode-site | keep | Definition lines 489–530; default on; plugin-local MCP/UI assets. Definition version 0.5.0 differs from package/manifest 0.5.1, an existing release-version skew rather than a culled dependency. |

### Official marketplace and stock cache

The live source is `https://cdn-zcode.z.ai/zcode/official-plugin/marketplace.json` (`packages/shared/src/plugin-marketplaces.ts`). On 2026-12-14 it contained 57 listed plugins; this audit covers the eight non-built-ins present in the stock cache. All six still-listed artifacts were downloaded and matched their catalog SHA-256 before inspection. `run-fpa` and `vet-companies` are absent from the current catalog, so their cached payloads are the evidence; absence upstream is not a fork-caused drop.

| Name | Classification | Reason and evidence |
| --- | --- | --- |
| blender | keep | Live 0.4.1 ZIP, SHA-256 `270686cee47bb8e693881138939c06c247e96e91bcd936b93f2a26a0c713d16a`; skill-only payload with no culled references. |
| finance-search | keep | Live 0.2.2 ZIP, SHA-256 `07f8b08dfa0d301f7beabcdc440f8bb87bad229d4f8d7169c0c94cfd05776f22`, and cached 0.1.0 were checked; MCP configuration only, with no culled references. |
| github | keep | Live 0.1.4 ZIP, SHA-256 `cf6b899331709398421b670e61f6cb2cb2aaefc31fae95330da66a9cfecdc8fe`; GitHub CLI skills/scripts with no culled references. |
| gitlab | keep | Live 0.1.3 ZIP, SHA-256 `398816e8782b1aa40b8f1f920805242c3a8688764c3073ef4576f0ae1d602c8a`; GitLab CLI skills with no culled references (`arms` search hits are a branch name). |
| mimosa | keep | Live 1.0.4 ZIP, SHA-256 `50d4da2cc1a24c63db06b51758699d5ffbf22aa4c79ae001a823e8177f0a1fe7`; its cached payload is identical to the live payload. Independent verification passed the manifest's Ed25519 signature, public-key fingerprint `f076043b8a7b5783e930fb900668749aedab1e34e6738a32d00f0625dccfa45a`, and all 35 payload file hashes. The readable wrapper uses Node builtins and local stdio, not ZCode telemetry. `MIMOSA_HOOK_BLOCK=warn` remains a documented valid mode. |
| run-fpa | keep | Stock cache `~/.zcode/cli/plugins/cache/zcode-plugins-official/run-fpa/0.1.1`: content-only agents/commands/skills with no culled references; no longer listed in the live catalog. |
| unreal-engine | keep | Live 0.1.3 ZIP, SHA-256 `422e2792916c2290d2147faf8661c0f317255db173647cacea09da8ae969d904`; external MCP endpoint plus skills, with no culled references. |
| vet-companies | keep | Stock cache `~/.zcode/cli/plugins/cache/zcode-plugins-official/vet-companies/0.1.2`: content-only agents/commands/skills with no culled references; no longer listed in the live catalog. |

## Monitor

(issue monitor design and defaults)
