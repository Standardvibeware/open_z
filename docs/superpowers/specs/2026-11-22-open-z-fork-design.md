# open_z — ZCode fork design

Date: 2026-11-22
Status: draft for approval
Upstream: [zai-org/ZCode](https://github.com/zai-org/ZCode) (Apache-2.0, v3.18.2)

## Intent

Fork ZCode into a private product under `altpersona` that:

1. Treats OpenRouter as a first-class provider (as complete as the harness can express).
2. Deletes telemetry and nonessential bloat rather than toggling it off.
3. Keeps only the surfaces the user actually runs: desktop app + CLI/TUI.
4. Watches upstream's real issue tracker (`zai-org/feedback`) and, when a bug still applies to the fork, opens a session to fix it.

Why: the stock app phones home to Alibaba ARMS/cloudauth (Beijing/Shanghai), carries a large dead web/server stack, and only ships a narrow OpenRouter template. The user already runs the AppImage daily and already has an OpenRouter key.

## Goals

- `pnpm bootstrap` → `pnpm dev:desktop` and `pnpm build:zcode` work on Machine B (Node 24, pnpm 10).
- Zero outbound telemetry: no ARMS, no OTLP export, no device fingerprinting, no OSS snapshot upload code paths.
- OpenRouter usable as the default provider: full curated catalog + live model list + all three API types ZCode already speaks where OpenRouter exposes them.
- Private GitHub repo `Standardvibeware/open_z`, remote push works via existing `gh` auth.
- Issue monitor: periodic scan of `zai-org/feedback` → applicability filter → auto-spawned fix session for issues that still apply to this fork.

## Non-goals / anti-goals

- Not a public fork marketing effort; no upstream PRs required.
- Not rewriting ZCode's agent loop, TUI, or provider resolver architecture.
- Not supporting `packages/web`, `packages/server`, remote-control, or web-share.
- Not keeping any telemetry "just in case" behind a flag — delete it.
- Not copying OpenRouter's entire live catalog into the builtin JSON as static config (upstream deliberately avoids this; we add a sync path instead).
- Not patching the stock AppImage — this fork is built from source.

## Constraints

- Apache-2.0: keep LICENSE, retain attribution, note modifications.
- Machine B: no SSD, 16 GB RAM, HDD I/O — clone/build on `/mnt/data` (already there), avoid thrashing `/`.
- `pnpm` is not installed globally; use `corepack` (Node 24.22.2 present) or the repo's `mise.toml` versions (pnpm 10.33.2).
- ZCode's own GitHub repo has `has_issues: false`; the live tracker is `zai-org/feedback` (1304 open, mostly Chinese).
- Prior audit (2026-11-05/12) already mapped telemetry hosts and confirmed `/etc/hosts` block on this machine — fork should make that block redundant for this build, not replace it for stock AppImage.
- Feedback issues are often vendor-account-specific (OAuth, Coding Plan, chat.z.ai) — monitor must filter hard or it will spawn useless sessions.

## Approaches considered

### A. Full monorepo cull (chosen)

Keep the monorepo; delete `packages/web`, `packages/server`, `packages/web-share`, `packages/zcode-server-cli`, and remote-control entry points; strip telemetry modules from `packages/desktop`, `packages/shared`, `packages/services`, `apps/zcode-cli`; expand OpenRouter in `config/provider/zcode-builtin.json` + runtime catalog sync; add issue-watch tooling as a separate script/timer.

- **Pros:** Desktop AppImage workflow preserved; CLI still builds; one repo, one CI story; matches how the user actually uses ZCode.
- **Cons:** Largest diff surface; typecheck/architecture scripts must be repaired after culls; Electron build stays heavy.

### B. CLI-only fork

Fork only `apps/zcode-cli` + shared packages it needs; drop Electron entirely.

- **Pros:** Much smaller; faster builds; easiest telemetry strip.
- **Cons:** User runs the desktop AppImage daily — loses the primary surface. Rejected.

### C. Patch stock AppImage (status quo)

Keep binary patches + `/etc/hosts` block; no source fork.

- **Pros:** Zero build cost.
- **Cons:** Patches die on every update; no OpenRouter expansion; telemetry code still on disk. Rejected — this project is explicitly a source fork.

## Decisions already made

| Decision | Choice |
| --- | --- |
| Surfaces kept | Desktop (`packages/desktop`) + CLI (`apps/zcode-cli`) |
| Surfaces culled | Web client, server, web-share, remote-control, zcode-server-cli |
| Telemetry | Delete modules and call sites; no kill-switch flag left behind |
| Plugins | Audit built-in/marketplace plugins that depend on telemetry or server APIs; disable or port each one; document the list |
| OpenRouter | Primary provider: keep anthropic-messages template, add chat-completions + responses entries where valid, add live `/v1/models` catalog sync, keep attribution headers + reasoning param handling |
| Issue tracker to watch | `zai-org/feedback` (not `zai-org/ZCode` — issues disabled there) |
| Issue filter | English or easily translatable; reproduces on 3.18.x source; touches code paths we kept (desktop/CLI/provider/telemetry-adjacent); skip billing/account/chat.z.ai-only |
| Fix sessions | Spawned automatically by a local monitor (systemd timer + script), one session per accepted issue, work lands on a branch in the fork |
| GitHub | Private repo `Standardvibeware/open_z`; stored credential authenticates as `Standardvibeware` |
| Repo location | `/mnt/data/projects/open_z` (this directory) |
| Name | `open_z` (folder name; GitHub name can match) |

## Design

### 1. Repo bootstrap

1. `gh repo create Standardvibeware/open_z --private --source . --push` after initial import, or create empty and push.
2. Clone/fork `zai-org/ZCode` into this directory (git remote `upstream` for pulling tags; `origin` = private repo).
3. First commit on `main`: import upstream v3.18.2, then a `fork-baseline` tag.
4. Keep `LICENSE` (Apache-2.0) and add a short `FORK.md`: what was removed, what was added, how to rebuild.

### 2. Surface cull

Delete directories:

- `packages/web`
- `packages/web-share`
- `packages/server`
- `packages/zcode-server-cli`
- remote-control related scripts under `scripts/` and `packages/desktop` (identify via `dep:graph` / imports of `@zcode/server` / `@zcode/web`)

Then repair:

- Root `package.json` scripts (`dev:web*`, `typecheck` list, `verify:pre-push`, `build:bootstrap` filters).
- `tsconfig` project references.
- Architecture governance baselines (`scripts/architecture/*`) — re-baseline after cull rather than fighting stale rules.
- Any desktop code that imports server/web contracts: replace with no-op or local-only stubs only where required to keep desktop booting.

Success criterion: `pnpm typecheck` and `pnpm lint` pass; `pnpm dev:desktop` launches; `pnpm build:zcode` produces a CLI tarball.

### 3. Telemetry removal

Known surface (from audit + repo search, ~236 files mention telemetry/ARMS/deviceMid):

| Area | Action |
| --- | --- |
| `packages/desktop` ARMS RUM bootstrap (`appARMSBootstrap.ts`, `armsUserIdentity.ts`, `desktopDeviceMid.ts`, `desktopNetworkTelemetry.ts`, …) | Delete modules; remove init calls from main entry |
| `packages/shared` `telemetry.ts`, `env.ts` ARMS endpoints, `zcode-protocol-v4/telemetry.ts` | Strip endpoints and reporters; keep types only if imported by non-telemetry code (prefer delete) |
| `packages/ui` `*ArmsTelemetry.ts`, `*telemetry.ts` funnel/perf modules | Delete; remove call sites in components |
| `packages/services` `telemetryCore.ts`, `agentTelemetryEnv.ts` | Delete; ensure agent spawn env no longer injects `ZCODE_TELEMETRY_*` / `OTEL_*` |
| `apps/zcode-cli/packages/telemetry`, `adapters` telemetry, `bash-resource-telemetry` | Delete package or reduce to empty stub if workspace requires it |
| `packages/server` deviceMid | Gone with server cull |
| Build-time `__ZCODE_ARMS_RUM_ENDPOINT__` / `__ZCODE_TELEMETRY_REPORT_ENDPOINT__` | Remove defines from `scripts/build-time-config.mjs` / tsup configs |
| Plugin telemetry hooks | Per-plugin audit (below) |

Also remove:

- Cloudauth / device fingerprint string constants if any remain in desktop main.
- Any OSS upload helpers beyond the user-initiated feedback attachment path (already mostly gone upstream in 3.18.x — verify with grep after clone).

Success criterion: `grep -riE 'aliyuncs|arms|deviceMid|OTEL_EXPORTER' packages apps scripts` returns no runtime reporter paths (docs may mention history — update docs in same PR). Boot the desktop app and confirm no connections to Aliyun hosts (existing `/etc/hosts` block can stay as belt-and-suspenders until verified).

### 4. Plugin sort

After telemetry strip:

1. Inventory built-in plugins and marketplace plugins the user has installed (`~/.zcode/cli/plugins/cache/...` is stock; fork will have its own cache).
2. Classify each: **keep** (no telemetry/server dep), **port** (minor API shims), **drop** (requires ARMS/server/web).
3. `mimosa` ("Code Security Protection"): signed vendor payload, independent of ZCode telemetry — keep, still honours `MIMOSA_HOOK_BLOCK=warn`.
4. Record the list in `FORK.md`.

### 5. OpenRouter completeness

Current upstream state (revision 44 builtin config):

- Template `openrouter`: `anthropic-messages` only, base `https://openrouter.ai/api`, 70 curated models, 18 default-enabled.
- Attribution headers (`X-OpenRouter-Title`, `X-OpenRouter-Categories`) already implemented in `packages/shared/src/openrouter-attribution.ts`.
- Reasoning param contract for GLM/DeepSeek/Kimi/Qwen/MiMo on OpenRouter Messages already fixed upstream (todo-145).
- Upstream explicitly does **not** copy OpenRouter's full dynamic catalog.

Fork additions:

1. **API types:** add `openai-chat-completions` and `openai-responses` template entries for OpenRouter if the existing three-type execution chain can express them without new protocol adapters (it can — ZCode already speaks both for other providers). Models that only work on one schema get `templateModelRules` / `modelApiRules` accordingly. If a model needs a fourth protocol, leave it out and document.
2. **Live catalog sync:** new runtime path that fetches `https://openrouter.ai/api/v1/models` (public, no auth) and merges into the provider's selectable model list as *personal/derived* members (not a rewrite of builtin JSON). Cache to disk; refresh on provider open + daily. Preserve upstream's model-ID-as-returned rule (`openai/gpt-…`, `:free` suffixes as-is).
3. **Default provider:** when an OpenRouter key is present, offer OpenRouter as the default model provider in fresh configs (settings default, user-overridable).
4. **Key handling:** reuse existing `api-key` access + `https://openrouter.ai/keys` management URL; no OAuth path (OpenRouter doesn't need it).
5. Keep attribution headers on all OpenRouter traffic (required for app attribution).

Out of scope unless trivial: OpenRouter-specific extras (provider routing prefs, `:nitro`, cost caps UI) — note as future work in FORK.md.

### 6. Issue monitor

```
systemd --user timer (or system timer)
  → ~/monitors/zcode-feedback/watch.sh
      → gh api zai-org/feedback issues (open, type:Bug, recent)
      → filter (script):
           - title/body predominantly ASCII English OR has English repro
           - mentions desktop/CLI/provider/model/streaming/MCP/worktree (kept surfaces)
           - does NOT match billing|account|oauth|captcha|chat.z.ai|start plan|coding plan|token plan|3012|405
           - not already tracked in local state file
      → for each hit: write issue brief → spawn claude session (claude -p or SDK)
           cwd = /mnt/data/projects/open_z
           prompt = "Reproduce, fix on branch fix/feedback-<n>, open PR or leave branch"
      → state: ~/.local/state/open_z-feedback-seen.json (issue number → status)
```

- Cadence: every 6–12 h (HDD-friendly; GitHub API is cheap).
- Rate: max 1–2 new fix sessions per run to avoid storming.
- Human gate (default ON): first N issues go to a dry-run log only; user flips `AUTO_FIX=1` after trusting the filter.
- Chinese-only issues: skip unless a translation is trivial and the repro is clear.

### 7. Private GitHub + maintenance

- `origin`: `https://github.com/Standardvibeware/open_z.git` via the stored Standardvibeware credential.
- Push protected-ish workflow: work on branches; `main` is the buildable fork.
- Version: track upstream tags in `upstream`; document rebase/merge policy in `FORK.md` (prefer merge of upstream tags, resolve conflicts once per release).
- Changelog: keep a terse `CHANGELOG.md` entry per fork release (what was culled/added).

## What's left to the builder (implementation plan inputs)

- Exact file list for telemetry deletion (grep-driven after clone; pattern above is the map).
- Exact remote-control / web import graph (use `pnpm dep:graph` after bootstrap).
- OpenRouter model split across three API types (query OpenRouter `/v1/models` + docs per model during implementation).
- Monitor script language: bash + `gh` + jq (conventional default; no new runtime).
- Whether architecture governance scripts are deleted or re-baselined (builder's call; prefer re-baseline if cheap, delete if they only exist to protect upstream layout).

## Verification plan

1. Clean clone → `pnpm bootstrap` → `pnpm typecheck` → `pnpm lint`.
2. `pnpm dev:desktop` launches; no Aliyun connections (`ss`/app-watch style check).
3. `pnpm build:zcode` tarball installs; TUI starts; OpenRouter key + one model completes a turn.
4. Grep gates: no `deviceMid` writers, no `armsRum`, no `OTEL_EXPORTER` runtime usage.
5. Monitor dry-run: script lists ≥1 plausible English bug from feedback and correctly rejects billing/account issues.
6. `gh repo view Standardvibeware/open_z` is private; push from this clone succeeds.
