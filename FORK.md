# open_z — fork charter

This is an independent community fork of [zai-org/ZCode](https://github.com/zai-org/ZCode). Open Z Code is not affiliated with, endorsed by, or sponsored by z.ai or the upstream ZCode project; ZCode and z.ai names and marks belong to their respective owners.

- **Upstream:** https://github.com/zai-org/ZCode
- **Baseline tag:** `fork-baseline` (upstream `v3.18.2`)
- **Upstream sync:** merged upstream `v4.2.0` (`82a618d4`, 2026-12-14) on top of v3.18.2; root version `4.2.0`, CLI `0.18.4`
- **License:** Apache-2.0 — see [LICENSE](LICENSE). This fork retains upstream's Apache-2.0 license and attribution. Modifications to the upstream codebase are recorded below.

**This is an independent fork; modifications are listed below.**

## Culled

Removed `packages/web`, `packages/server`, `packages/web-share`, `packages/zcode-server-cli`, `packages/share-ui` (orphaned by the web-share cull), and the remote-control entry points. Desktop (`packages/desktop`) and the CLI (`apps/zcode-cli`) are the only surfaces that remain. Remote workspace support (SSH/WSL) is retained through vendored copies of the needed server helpers under `packages/desktop/src/{host,main}/fork/`. Both READMEs carry a fork banner and were rewritten for the fork's actual desktop/CLI commands; upstream docs that still reference removed packages/commands/telemetry APIs carry a `FORK(open_z) culled-surface notice` banner, and `scripts/check-stale-doc-phrases.mjs` fails unmarked current docs that mention removed packages/commands/telemetry APIs.

## Data isolation and updates

- User-level data root is `~/.open-z-code/` (or `{dataBaseDir}/.open-z-code/` when the configurable data directory is set), via `OPEN_Z_DATA_DIR_NAME` in `packages/shared/src/env.ts`. Desktop `v2/`, CLI `cli/`, credentials, logs, task/session databases, skills, commands, plugins, workflows, memories, worktrees, and remote prompt attachments all live there; upstream `~/.zcode/` is neither read nor written. Workspace-local project config remains `<workspace>/.zcode/` (`.zcode/config.json`, `.zcode/AGENTS.md`, `.zcode/skills`, `.zcode/workflows`, etc.).
- Upstream auto-update is replaced by notification-only GitHub Releases checks (`OPEN_Z_UPDATE_NOTIFICATION_ONLY = true`): desktop `initAutoUpdater` never initializes electron-updater or the z.ai manifest/CDN, and the z.ai force-update startup gate is skipped. Instead it queries `Standardvibeware/open_z` GitHub Releases, shows the existing update indicator/menu/dialog for a newer version, and the dialog only offers “View release” (opens the GitHub release page) — no download or install. It checks once at startup and then hourly (`FORK_UPDATE_POLL_INTERVAL_MS`), while manual “Check for updates” still runs immediately. The GitHub Releases API is public and requires no token for normal access; optional authenticated access remains available via `ZCODE_UPDATE_GITHUB_TOKEN` or `~/.open-z-code/update-github-token`. Fork installers are upgraded manually from GitHub Releases.

### Vendored desktop helpers

`packages/desktop/src/{host,main}/fork/` hold locally vendored copies of helpers that lived in the removed `packages/server` (remote backend types, environment detection, POSIX shell quoting, remote asset/CDN helpers). Host and Main are separate bundle entrypoints, so their copies are intentionally not cross-imported. Drift policy: when upstream changes a server helper, port the same change to both copies and run the desktop typecheck/build + isolated boot gate; `host/fork/backend.ts` and `main/fork/backend.ts` differ only in host/main-specific comments/imports, while `detectEnv.ts` and `posixShell.ts` are byte-identical.

## Telemetry

ARMS, OTLP export, deviceMid fingerprinting, OSS snapshot upload, and the associated funnels were deleted outright, not gated. The v4.2.0 merge re-applied the cull: upstream conversation-telemetry services/modules, ARMS/OTLP wiring, and telemetry-only tests were dropped again. Verified gates: zero non-loopback connections from Electron, no Aliyun hosts in source, grep gates return zero runtime hits. The stock AppImage's `/etc/hosts` block remains as belt-and-suspenders for the unmodified binary.

Retained compatibility shells (no network egress; kept because upstream call sites, protocol V4 contracts or tests still reference them):
- `packages/shared/src/telemetry.ts` — only `sanitizeTelemetrySkillName` (with secret-shape rejection); no payload types or reporters.
- `packages/ui/src/lib/appTelemetry.ts` — OAuth/interface-mode helper functions plus no-op `reportAppTelemetryEvent`; `codingPlanFunnelTelemetry.ts` — plan-state parsing/types plus no-op upgrade click report; `userActionTelemetry.ts` — pure passthrough wrapper around product actions.
- `packages/ui/src/v4/telemetry/{ConversationTelemetryAttachment.tsx,conversationTelemetrySupervisor.ts,conversationPromptTelemetry.ts}` — structural seed/supervisor no-op hooks used by Composer/SessionPane; `packages/ui/src/lib/sessionOpenArmsTelemetry.ts` — type definitions only.
- `apps/zcode-cli/packages/telemetry` shim package + `apps/zcode-cli/packages/bootstrap/src/telemetry-bootstrap.ts` identity passthrough (complete no-op writer port; empty object cast previously crashed `--prompt`).
- CLI local-ttft observation chain (`bootstrap/src/zcode-protocol-v4/local-ttft*`, `conversation-telemetry-facts.ts`, `core/src/runtime/methods/turn.ts` stage timings, `v4-gateway.ts` ttft fields) — protocol-V4 contract/tests still reference these pure facts; no exporter remains.

Removed/retired during the 2026-12-14 cleanup: no-op UI modules `promptTemplateTelemetry`, `reactErrorArmsTelemetry`, `sessionCreateTelemetry`, `uiPerfArmsTelemetry`, `launchToInputReport`, `useOnboardingTelemetry`, `useSessionOpenArmsTelemetry`, `useSessionSubscriptionErrorTelemetry`, `offPeakTelemetry`, `automationTelemetry` and their call sites; dead `HostResponseTypes.NetworkTelemetryBatch`/`hostNetworkTelemetryBatchResponseSchema`; E2E telemetry-capture helper and telemetry-only E2E specs/fixtures (telemetry assertions pruned from shared specs, marketing no-op report helper removed/retitled).

## OpenRouter

- Templates: `openrouter` (Anthropic Messages, base `https://openrouter.ai/api`, retained ID for saved instances), plus `openrouter-responses` (`openai-responses`, base `https://openrouter.ai/api/v1`) and `openrouter-chat` (`openai-chat-completions`, same base), in the documented Responses → Messages → Chat order. All three share the same curated 72-model list (updated from upstream v4.2.0 plus upstream 4.2.3's `gpt-6.3-astra`, including MiniMax-M4 and Gemini 4 additions); model IDs are byte-identical to OpenRouter's catalog.
- Attribution headers (`X-OpenRouter-Title`, `X-OpenRouter-Categories`) are preserved on all traffic.
- Live catalog sync: `packages/provider-node/src/openrouter-model-catalog.ts` fetches `https://openrouter.ai/api/v1/models` without auth, caches it under the provider runtime directory with a 24-hour TTL, and merges new IDs into the in-memory template membership (never into `zcode-builtin.json`). Live-only members are disabled by default.
- Default provider: a fresh draft recommends the first model of a visible OpenRouter provider with a non-empty API key; nothing is written back to personal config and an existing selection is untouched.

## Common provider templates

- In addition to upstream's OpenAI, Anthropic, Google, Chinese/regional providers, SiliconFlow and OpenCode Go/Zen templates, the fork bundles API-key templates for **Groq** (`groq`), **Mistral** (`mistral`), **Together AI** (`togetherai`), **Fireworks AI** (`fireworks-ai`), **Cerebras** (`cerebras`), **Perplexity** (`perplexity`), **Cohere** (`cohere`), **DeepInfra** (`deepinfra`), **Hugging Face** (`huggingface`), **Ollama Cloud** (`ollama-cloud`), **Ollama (Local)** (`ollama-local`), **NVIDIA NIM** (`nvidia`), **Novita AI** (`novita-ai`) and **Vercel AI Gateway** (`vercel`).
- The thirteen cloud templates use `openai-chat-completions` with verified provider base URLs and `api-key` access (management links point at each provider's key console). Each has 2–8 curated members with explicit `templateModelRules`: context/output limits, input modalities, and tool support come from the bundled models.dev snapshot (2026-12-14); reasoning metadata uses a conservative single enabled/disabled state with no extra request parameter, and native JSON Schema output stays disabled unless verified per provider.
- `ollama-local` points at `http://127.0.0.1:11434/v1`, has no built-in model IDs because local tags are machine-specific, and lets the user add their pulled models from the provider settings (or edit the base URL for a remote Ollama server). Because the provider schema requires a nonblank API key, enter the conventional placeholder `ollama` when creating the provider (template config itself cannot carry an API key).
- Perplexity's models expose `tool_call: false` in models.dev and are marked accordingly (chat/search use only). Providers requiring deployment names or cloud credential chains (Azure OpenAI, Bedrock, Vertex), plus other local endpoints such as LM Studio, remain available through the custom-provider option rather than fixed API-key templates.
- Vendor posture: the fork removes the excluded provider template and all excluded-vendor curated members/rules from every provider template (including OpenCode Go/Zen entries), per the standing no-xAI rule. Provider config revision is `57`, built from upstream v4.2.0's revision `53` catalog plus upstream 4.2.3's `gpt-6.3-astra` addition (upstream revision `55` delta; xAI entries kept excluded), re-applying the fork's vendor filter, OpenRouter sibling templates and common provider templates (including `ollama-local`); upstream sync will conflict on `config/provider/zcode-builtin.json`, resolve in favor of the fork's edits.
- Built-in provider config refresh: remote CDN release downloads are disabled and the bundled `config/provider/zcode-builtin.json` is authoritative (old Active caches are overwritten from it). Upstream's CDN revision re-adds xAI entries and lacks the fork's OpenRouter templates, so refreshing it would undo this fork's provider changes.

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

The monitor lives in `tools/issue-monitor` and is installed at `~/monitors/zcode-feedback` via `tools/issue-monitor/systemd/install-systemd.sh`. It queries `zai-org/feedback` and applies a hard filter (English title, kept surface, no billing/account/plan/telegram/mobile/marketing noise, recent only). `AUTO_FIX=0` by default; it lists candidates and spawns nothing. Flip `AUTO_FIX=1` only after trusting the dry-run. State is `~/.local/state/open_z-feedback-seen.json`. The timer runs every 12 hours with `Persistent=true`.

## Verification gates

Desktop changes are verified by four gates, in order of increasing cost:

1. `pnpm typecheck` and `pnpm lint`. (`pnpm typecheck` excludes renderer/preload projects by design; those are covered by gates 2–4.)
2. Production desktop build: `pnpm --filter @zcode/desktop build:no-runtime-assets`.
3. Isolated dev boot plus the renderer-load check: `pnpm verify:desktop` runs gate 2, then `scripts/check-desktop-boot.mjs` (which drives `tools/dev-boot-isolated.sh` and `tools/renderer-load-check.mjs`; Linux Xvfb only). `verify:pre-push` now runs `pnpm typecheck` + `pnpm verify:desktop` before affected engineering tests.
4. The wdio e2e smoke spec on Xvfb: `cd packages/desktop && xvfb-run -a -s "-screen 0 1600x1000x24" pnpm test:e2e:serial -- --spec test/e2e/infrastructure/smoke/smoke.test.ts`. After a reboot, copy the downloaded chromedriver into the exact-version path: `mkdir -p /tmp/chromedriver/linux-152.0.7977.130/chromedriver-linux64 && cp /tmp/chromedriver/linux-152.0.7977.82/chromedriver-linux64/chromedriver /tmp/chromedriver/linux-152.0.7977.130/chromedriver-linux64/chromedriver`. Retry once on a `toBeDisplayed` timeout when the machine is busy.

Telemetry grep gates (zero non-comment hits for runtime identifiers), the CLI build (`node scripts/build-desktop-agent-cli.mjs && pnpm --filter @zcode/cli build`), and the OpenRouter end-to-end turn are additional gates for the full verification task.

## Upstream sync

```bash
cd /mnt/data/projects/open_z
git fetch upstream --tags
git merge upstream/main   # or a specific upstream tag
# resolve conflicts in: package.json, culled paths (prefer our deletion),
# telemetry files (prefer our deletion), provider config (careful merge)
pnpm typecheck && pnpm lint && pnpm docs:stale-phrases:check
# re-run the telemetry grep gates and the monitor filter test
bash tools/issue-monitor/test-filter.sh
# new upstream docs that mention culled packages/telemetry APIs need the fork notice
```

Prefer merging upstream tags over rebasing so the fork's deletion decisions are recorded as explicit conflict resolutions.

## License

Apache-2.0, retained from upstream. `LICENSE` and `NOTICE.md` are byte-identical to upstream `zai-org/ZCode` v4.2.0. Desktop packages stage `LICENSE`, `NOTICE.md`, `THIRD-PARTY-NOTICES.md`, and Electron/Chromium notices into application resources.

All commentable upstream files modified by this fork carry a dated notice (`Modified by the Open Z Code fork (open_z) from upstream ZCode on YYYY-MM-DD; see FORK.md.`). These are the modified files whose formats cannot carry inline comments, recorded with their last modification date:

- `2026-12-10` `apps/zcode-cli/packages/telemetry/package.json`
- `2026-11-23` `apps/zcode-cli/skills-lock.json`
- `2026-12-14` `config/provider/zcode-builtin.json`
- `2026-12-14` `config/provider/zcode-builtin.test.json`
- `2026-12-15` `package-lock.json`
- `2026-12-15` `package.json`
- `2026-12-14` `packages/desktop/package.json`
- `2026-12-10` `packages/desktop/test/e2e/conversation-ci-spec-duration-weights.json`
- `2026-12-10` `packages/desktop/test/e2e/spec-duration-weights.json`
- `2026-11-23` `packages/desktop/tsconfig.e2e.json`
- `2026-12-14` `packages/shared/package.json`
- `2026-12-14` `pnpm-lock.yaml`
- `2026-12-15` `scripts/engineering-test-files.json`
- `2026-12-14` `third-party/inventory.json`
