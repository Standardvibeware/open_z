# open_z — current state

_Last updated: 2026-12-14_

## What this project is

Private GitHub fork `Standardvibeware/open_z` of [zai-org/ZCode](https://github.com/zai-org/ZCode), synced to upstream **v4.2.0** (root `4.2.0`, CLI `0.18.4`). Desktop (`packages/desktop`) + CLI (`apps/zcode-cli`) only. `main` includes the v4.2.0 merge + cleanup pass; always verify remote with `git status -sb` / `git log` before assuming a hash. Modification charter/sync policy: `FORK.md`. Detailed SDD ledger: `.superpowers/sdd/2026-11-22-open-z-fork/progress.md` (gitignored, source of truth for history). Plan: `docs/superpowers/plans/2026-11-22-open-z-fork.md`.

## Decisions that still hold (and why)

- **Culled surfaces**: `packages/web`, `packages/server`, `packages/web-share`, `packages/zcode-server-cli`, `packages/share-ui` (orphan deleted 2026-12-14; lockfile + dependency-graph + third-party inventory updated), remote-control entry points. On upstream merges keep those dirs deleted and remove upstream-new files inside them. Remote workspace support via vendored helpers under `packages/desktop/src/{host,main}/fork/` (provenance/drift policy in `FORK.md`).
- **Telemetry deleted, not gated**: ARMS/OTLP/deviceMid/funnels and upstream conversation-telemetry modules/services removed. No real reporting remains. Pure no-op UI modules were deleted with call sites; retained shells (no egress) and rationale are listed in `FORK.md` under Telemetry: `shared/src/telemetry.ts` (only `sanitizeTelemetrySkillName`), `ui/src/lib/appTelemetry.ts`, `codingPlanFunnelTelemetry.ts`, `userActionTelemetry.ts`, `ui/src/v4/telemetry/{ConversationTelemetryAttachment,conversationTelemetrySupervisor,conversationPromptTelemetry}`, `shared`/`ui` `sessionOpenArmsTelemetry.ts` (types only), CLI `@zcode/telemetry` shim + `telemetry-bootstrap.ts` (complete no-op writer port), CLI local-ttft/V4 fact observation chain (contract/tests reference it; no exporter). Dead `NetworkTelemetryBatch` protocol types removed. E2E telemetry-capture helper and telemetry-only E2E specs/fixtures deleted; telemetry assertions pruned from shared specs; marketing no-op report helper removed and titles corrected.
- **Provider config fork-owned**: `config/provider/zcode-builtin.json` + `.test.json` revision **56** (upstream 53 + fork edits), **52 templates** and **571 template model rules**. Excluded vendor template/members/rules stripped from every template. OpenRouter siblings `openrouter-responses`, `openrouter`, `openrouter-chat` share **71 curated models**, **17 enabled**; every member has an explicit rule (4 new Google Gemini rules disabled). Common provider templates: `groq`, `mistral`, `togetherai`, `fireworks-ai`, `cerebras`, `perplexity`, `cohere`, `deepinfra`, `huggingface`, `ollama-cloud`, `ollama-local`, `nvidia`, `novita-ai`, `vercel` — 85 explicit model rules for the cloud templates (OpenAI chat-completions with provider base URLs); `ollama-local` targets `http://127.0.0.1:11434/v1` with no built-in model IDs (user adds local tags and enters placeholder key `ollama`; template config cannot carry apiKey). Perplexity members have `supportsToolCall: false`; reasoning option maps send no extra params and JSON Schema output stays disabled. Formal/test providerConfigRules identical; test has +12 test-only providerSiteRules.
- **Bundled provider config authoritative**: remote CDN refresh disabled in CLI/desktop (`bundledAuthoritative` / `zcodeBuiltinBundledAuthoritative`); stale Active caches overwritten from bundled release. Prevents upstream CDN revisions from re-adding excluded vendors or dropping OpenRouter templates.
- **Issue monitor**: `tools/issue-monitor` (`~/monitors/zcode-feedback` via `tools/issue-monitor/systemd/install-systemd.sh`). `AUTO_FIX=0` default; dry-run lists candidates, only attempted spawns write `~/.local/state/open_z-feedback-seen.json`; filter 14-day/English/kept-surface/control-char stripping; spawned `claude -p` pinned to `CLAUDE_MODEL` default `opencode-go/deepseek-v4.1-flash`; issue text JSON/angle-escaped as untrusted.
- **Model constraint**: open_z sessions use only `opencode-go/deepseek-v4.1-flash` (`~/.claude/settings.json`, `CLAUDE_CODE_MAX_CONTEXT_TOKENS=1000000`).

## Current architecture map (fork-relevant)

- `packages/desktop`: Electron main/host/preload/renderer. Upstream v4.2.0 crash dialog/preinstalled tools retained; telemetry removed. `src/renderer/src/main.tsx` keeps only `restartAfterCrash` from upstream startup hooks. `src/{host,main}/fork/` are vendored server helpers (host/main separate bundle entrypoints; see FORK.md).
- `apps/zcode-cli`: Agent CLI/TUI/runtime. Upstream v4.2.0 packages; CLI bundle requires `node scripts/build-desktop-agent-cli.mjs` first, then `pnpm --filter @zcode/cli build`. `@zcode/telemetry` shim + local-ttft recorder remain as no-op/contract shells (FORK.md rationale).
- `packages/ui`: shared React UI/store. No-op report calls deleted from most call sites; remaining compatibility shells listed in FORK.md. `packages/ui/src/v4/sessionOpenArmsTelemetry` path retained (types only) to avoid an unmanaged-new-file architecture violation.
- `packages/services`: host services. Conversation telemetry service removed after merge; `createZCodeAgentService` keeps `conversationTelemetryFact` emitter for V4 notification plumbing. `model-provider/providerConfigRuntime.ts` forwards bundled-authoritative flag.
- `packages/provider` / `packages/provider-node`: config model + runtime, OpenRouter live catalog sync, bundled-authoritative source, OpenRouter default preference.
- `packages/shared`: shared types/validation. `telemetry.ts` is now just `sanitizeTelemetrySkillName`; `zcode-protocol-v4` contract retained (`ConversationTelemetryFact`); `feedbackPrivacy.ts` remains alongside upstream `feedback-privacy/`.
- `tools/`: `issue-monitor/`, `dev-boot-isolated.sh`, `renderer-load-check.mjs`.
- `scripts/check-desktop-boot.mjs`: pre-push desktop boot gate (uses tools scripts, Linux/Xvfb only). `pnpm verify:desktop` = production desktop build + boot gate. `pnpm verify:pre-push` now includes `pnpm typecheck`, `pnpm verify:desktop`, plus existing lint/docs/db/architecture/engineering checks.
- Docs: `README.md` is now the English primary README aligned with upstream ZCode's centered-logo header (`public/logo/icons/1024x1024.png`), provider catalog, Mermaid component map, config/packaging, and verification sections; Chinese translation moved to `README.zh-CN.md` (old `README.en.md` removed; NOTICE link updated). The earlier custom SVG banner was removed to preserve the base project's visual identity. 135 upstream docs that mention culled packages/telemetry APIs carry `<!-- FORK(open_z) culled-surface notice -->` + banner. `scripts/check-stale-doc-phrases.mjs` fails unmarked current docs referencing removed packages/commands/telemetry APIs; marked historical docs are exempt from the culled-surface patterns (still checked for old phrase-list stale phrases). Fork design/plan docs excluded from culled pattern scan.
- Architecture policy: obsolete exceptions removed (conversation telemetry state machine, host resource telemetry, deleted host session-create telemetry path); task4 residue wording corrected.

## How to verify (commands from repo root)

- Freshness: `node scripts/check-workspace-freshness.mjs`
- Static: `pnpm typecheck`, `pnpm lint` (expected ~554 warnings, 0 errors as of 2026-12-14), `pnpm architecture:check --changed`, `pnpm architecture:check`, `pnpm docs:stale-phrases:check`, `pnpm db:schema:check`
- Tests: `pnpm test:engineering` (full ~2 min; 172 passed / 3 skipped on 2026-12-14) or `pnpm test:engineering <files>`
- CLI build: `node scripts/build-desktop-agent-cli.mjs` then `pnpm --filter @zcode/cli build` → `apps/zcode-cli/packages/cli/dist/zcode.cjs`
- Desktop gates: `pnpm verify:desktop` (production build ~25s + isolated Xvfb boot/renderer PASS; requires `xvfb-run`); full `pnpm verify:pre-push` includes it.
- Isolated boot manually: `tools/dev-boot-isolated.sh start && tools/dev-boot-isolated.sh wait 480`, `node tools/renderer-load-check.mjs --url-substr 5174`, `tools/dev-boot-isolated.sh stop` (scratch home `/tmp/open-z-check-home`, port 9229).
- E2E smoke: `cd packages/desktop && xvfb-run -a -s "-screen 0 1600x1000x24" pnpm test:e2e:serial -- --spec test/e2e/infrastructure/smoke/smoke.test.ts`. Known `toBeDisplayed` timing flake under HDD/load; retry when idle (passed 2026-12-14).
- Telemetry grep gates (expect 0 non-comment hits in `packages apps scripts` excluding tests/docs):
  - `aliyuncs\.com|armsRum|@arms/rum|deviceMid|OTEL_EXPORTER_OTLP`
  - `ZCODE_ARMS_RUM_ENDPOINT|ZCODE_TELEMETRY_REPORT_ENDPOINT|__ZCODE_ARMS|__ZCODE_TELEMETRY`
- Monitor: `bash tools/issue-monitor/test-filter.sh`; live dry-run `tools/issue-monitor/watch.sh` (22 candidates as of 2026-12-14, state stays `{}`).
- OpenRouter e2e with DeepSeek: scratch HOME with personal `provider_config.json` (`providerId: personal:openrouter`, `templateId: openrouter`, config group `standard-personal`, access api-key from `~/.config/openrouter/api_key`, personalModelIds/rule enabled for `deepseek/deepseek-v4.1-flash`, defaultModelSelection options `{reasoningLevel:"high"}`), then `--prompt 'Reply with exactly: OK'`; expect stdout `OK`, clean stderr, active cache rev 56.
- Provider template test: `pnpm --dir apps/zcode-cli/packages/bootstrap exec vitest run tests/openrouter-builtin-templates.test.ts` (covers OpenRouter siblings + common provider templates; root `test:engineering` does not include CLI package tests).

## Gotchas / environment facts (Machine B)

- After dev boot/E2E launch, `pnpm typecheck` fails TS6305 until `pnpm exec tsc -b packages/desktop/tsconfig.app-navigation.json --force`.
- CLI build bundles workspace packages from `dist/`; run `node scripts/build-desktop-agent-cli.mjs` after source changes.
- Turbo binary absent; composite `tsc -b packages/desktop` broken; use package-level builds.
- Do not fetch upstream with `--filter=blob:none` (partial clone promisor breaks merge); use full fetch/refetch; see LESSONS.
- Commit trailer: `Co-Authored-By: Claude Code <noreply@anthropic.com>`. `rm` is aliased `-i` (use `/bin/rm -f`). Environment hook blocks literal vendor naming in some shell commands/messages; avoid naming excluded vendor in commands.
- GitHub remote: `origin` is `https://github.com/Standardvibeware/open_z.git`. Global `gh` auth is `altpersona`, while the stored GitHub credential for `Standardvibeware` is under username `x-access-token` in `~/.git-credentials`; this clone uses a repo-local `credential.https://github.com.helper` (`.git/git-credential-open-z.mjs`, untracked) to select that credential. A fresh clone must authenticate as `Standardvibeware`.
- `packages/stream-animate` kept (referenced by bootstrap/architecture policy); `packages/share-ui` deleted.
- `pnpm fmt:check` fails at upstream baseline (not a gate).
- Auto-memory: `~/.claude/projects/-mnt-data-projects-open-z/memory/` (`project_open_z_fork.md`, `feedback_full_autonomy.md`, `feedback_deepseek_model_only.md`).
- Project continuity docs: root `DEV_NOTES.md`, `CHANGELOG.md`, `LESSONS.md`, `TODO.md` (created 2026-12-14, tracked).
