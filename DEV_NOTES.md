# open_z — current state

_Last updated: 2026-12-14_

## What this project is

Private GitHub fork `altpersona/open_z` of [zai-org/ZCode](https://github.com/zai-org/ZCode), currently synced to upstream **v4.2.0** (root version `4.2.0`, CLI `0.18.4`). Desktop app (`packages/desktop`) + CLI (`apps/zcode-cli`) only. `main` is at `a5ea18c1`, pushed to private `origin/main`; upstream remote `zai-org/ZCode` is public.

Modification charter and sync policy: `FORK.md`. Detailed task ledger: `.superpowers/sdd/2026-11-22-open-z-fork/progress.md` (gitignored, source of truth for prior SDD tasks). Plan: `docs/superpowers/plans/2026-11-22-open-z-fork.md`.

## Decisions that still hold (and why)

- **Culled surfaces**: `packages/web`, `packages/server`, `packages/web-share`, `packages/zcode-server-cli` and remote-control entry points are deleted. On upstream merges, keep those directories deleted and remove upstream-new files inside them. Remote workspace support stays via vendored helpers in `packages/desktop/src/{host,main}/fork/`.
- **Telemetry deleted, not gated**: ARMS/OTLP/deviceMid/funnels and upstream conversation-telemetry modules/services are removed. UI/CLI callers go through no-op shims (`packages/ui/src/v4/telemetry/conversationTelemetrySupervisor.ts`, `apps/zcode-cli/packages/telemetry/src/index.ts`, `packages/ui/src/lib/appTelemetry.ts`). The CLI telemetry shim must expose complete no-op writer methods (empty object cast crashes `--prompt`).
- **Provider config is fork-owned**: `config/provider/zcode-builtin.json` + `.test.json` are at revision **54** (upstream 53 + fork changes). Excluded vendor template/members/rules are stripped from every template. OpenRouter has three siblings in order `openrouter-responses`, `openrouter`, `openrouter-chat` sharing **71 curated models**, **17 enabled**. Every curated OpenRouter member has an explicit rule (4 new upstream Google Gemini rules default disabled). Formal/test providerConfigRules are identical; test file has +12 test-only providerSiteRules.
- **Bundled provider config is authoritative**: remote ZCode Built-in CDN refresh is disabled in CLI and desktop (`bundledAuthoritative` / `zcodeBuiltinBundledAuthoritative` in `packages/provider-node`, passed from `apps/zcode-cli/packages/bootstrap/src/app/process-provider-registry-runtime.ts`, `apps/zcode-cli/packages/cli/src/provider-runtime-env.ts`, `packages/services/src/node.ts`). Stale Active caches are overwritten from the bundled release. Reason: upstream CDN revisions re-add excluded vendor entries and drop our OpenRouter templates.
- **Issue monitor**: `tools/issue-monitor` (installed target `~/monitors/zcode-feedback` via `tools/issue-monitor/systemd/install-systemd.sh`). `AUTO_FIX=0` default; dry-run prints candidates, only attempted spawns write `~/.local/state/open_z-feedback-seen.json`. Filter: English title, kept-surface keywords, 14-day recency, noise exclusions, control chars stripped (`[[:cntrl:]]`). Spawned `claude -p` sessions are pinned to `CLAUDE_MODEL` default `opencode-go/deepseek-v4.1-flash` and issue data is JSON/angle-escaped in an untrusted block.
- **Model constraint**: open_z sessions use only `opencode-go/deepseek-v4.1-flash` (settings in `~/.claude/settings.json`, `CLAUDE_CODE_MAX_CONTEXT_TOKENS=1000000`). Monitor spawns also pin this model.

## Current architecture map (fork-relevant)

- `packages/desktop`: Electron main/host/preload/renderer. Start-up crash dialog and preinstalled tools come from upstream v4.2.0; telemetry wiring stays removed. `packages/desktop/src/renderer/src/main.tsx` keeps only `restartAfterCrash` from upstream startup hooks.
- `apps/zcode-cli`: Agent CLI/TUI/runtime. Upstream v4.2.0 packages (`core`, `adapters`, `bootstrap`, `telemetry` shim, `contracts`, `cli`) are built via `scripts/build-desktop-agent-cli.mjs` before the CLI bundle.
- `packages/ui`: shared React UI/store. Conversation telemetry callers route to the no-op supervisor shim; OAuth appTelemetry helpers remain as no-op wrappers.
- `packages/services`: host services. Conversation telemetry service was deleted again after merge; `createZCodeAgentService` keeps the `conversationTelemetryFact` emitter used by existing V4 notification plumbing. `packages/services/src/model-provider/providerConfigRuntime.ts` forwards the bundled-authoritative flag.
- `packages/provider` / `packages/provider-node`: provider config model + runtime, OpenRouter live catalog sync (`packages/provider-node/src/openrouter-model-catalog.ts`), bundled-authoritative source, OpenRouter default-provider preference.
- `packages/shared`: shared types/validation. `telemetry.ts` is the slim retained-types/sanitizers version; `zcode-protocol-v4` contract retained (including `ConversationTelemetryFact`). `feedbackPrivacy.ts` remains alongside upstream `feedback-privacy/` directory.
- `tools/`: `issue-monitor/`, `dev-boot-isolated.sh`, `renderer-load-check.mjs`.
- `docs/testing/conversation-session-e2e-coverage-matrix.md` + `scripts/audit-conversation-session-case-coverage.mjs`: fork marks BG/TM specs retired (deleted with telemetry); with-tests stat is 125.

## How to verify (commands from repo root)

- Freshness/baseline: `node scripts/check-workspace-freshness.mjs`
- Static gates: `pnpm typecheck`, `pnpm lint` (expected 556 warnings, 0 errors as of 2026-12-14), `pnpm architecture:check --changed`, `pnpm architecture:check`
- Engineering tests: `pnpm test:engineering <files>` or full `pnpm test:engineering` (~2 min; 172 passed / 3 skipped on 2026-12-14)
- CLI build: `node scripts/build-desktop-agent-cli.mjs` then `pnpm --filter @zcode/cli build` → `apps/zcode-cli/packages/cli/dist/zcode.cjs`
- Desktop production build: `pnpm --filter @zcode/desktop build:no-runtime-assets`
- Isolated boot + renderer gate: `tools/dev-boot-isolated.sh start && tools/dev-boot-isolated.sh wait 480`, then `node tools/renderer-load-check.mjs --url-substr 5174`, then `tools/dev-boot-isolated.sh stop` (scratch home `/tmp/open-z-check-home`, port 9229; never touches real `~/.zcode`). Note: the `.superpowers/sdd/.../tools/` copies are the original copies; use `tools/` versions.
- E2E smoke: `cd packages/desktop && xvfb-run -a -s "-screen 0 1600x1000x24" pnpm test:e2e:serial -- --spec test/e2e/infrastructure/smoke/smoke.test.ts`. On a busy HDD this hits a known `toBeDisplayed` timing flake; rerun when machine is idle (verified PASS 2026-12-14).
- Telemetry grep gates (expect 0 non-comment hits in `packages apps scripts` excluding tests/docs):
  - `aliyuncs\.com|armsRum|@arms/rum|deviceMid|OTEL_EXPORTER_OTLP`
  - `ZCODE_ARMS_RUM_ENDPOINT|ZCODE_TELEMETRY_REPORT_ENDPOINT|__ZCODE_ARMS|__ZCODE_TELEMETRY`
- Monitor: `bash tools/issue-monitor/test-filter.sh`; live dry-run `tools/issue-monitor/watch.sh` (22 candidates as of 2026-12-14, state stays `{}`).
- Full pre-push gate: `ZCODE_PRE_PUSH_BASE=origin/main pnpm verify:pre-push` (or normal `git push`, hook computes remote base). Full merge-sized changes select 175/175 engineering specs and the affected runner intentionally skips them; run full `pnpm test:engineering` separately after big merges.
- OpenRouter e2e with configured DeepSeek: scratch HOME with personal `provider_config.json` (`providerId: personal:openrouter`, `templateId: openrouter`, config group `standard-personal`, access api-key from `~/.config/openrouter/api_key`, personalModelIds/rule enabled for `deepseek/deepseek-v4.1-flash`, defaultModelSelection with `options: { reasoningLevel: "high" }`), then `--prompt 'Reply with exactly: OK'`; expect stdout `OK`, clean stderr, active builtin cache revision 54.

## Gotchas / environment facts (Machine B)

- After any dev boot or E2E launch, `pnpm typecheck` fails TS6305/TS7006 until `pnpm exec tsc -b packages/desktop/tsconfig.app-navigation.json --force`.
- CLI `pnpm --filter @zcode/cli build` bundles workspace packages from their `dist/`; run `node scripts/build-desktop-agent-cli.mjs` (or build telemetry/bootstrap) after source changes or the bundle uses stale code.
- CLI turbo binary is absent; composite `tsc -b packages/desktop` is broken at baseline; use package-level builds.
- `git fetch --filter=blob:none upstream main` left upstream marked promisor/partial and broke merge blob fetch; fixed by unsetting `remote.upstream.promisor` / `partialclonefilter` and `git fetch --refetch --no-filter --no-tags upstream main`. Do not re-enable blobless fetch.
- Local `git` tooling: commit trailer for this repo/session is `Co-Authored-By: Claude Code <noreply@anthropic.com>`; `rm` is aliased `-i` (use `/bin/rm -f`); the environment hard-blocks literal vendor naming in some shell-hook paths (stand without naming excluded vendor in commands/messages when possible).
- `packages/share-ui` remains an orphaned package (~1783 files); deferred cleanup item, no runtime references. `packages/stream-animate` is kept (referenced by bootstrap/architecture policy).
- `pnpm fmt:check` fails at upstream baseline (pre-existing; not a gate).
- Auto-memory for this project is at `~/.claude/projects/-mnt-data-projects-open-z/memory/` (`project_open_z_fork.md`, `feedback_full_autonomy.md`, `feedback_deepseek_model_only.md`).
