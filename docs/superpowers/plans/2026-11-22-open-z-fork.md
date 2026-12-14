# open_z Fork Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fork zai-org/ZCode into a private `Standardvibeware/open_z` repo with web/server culled, telemetry deleted, OpenRouter as a first-class provider, and an auto-monitor that spawns fix sessions for upstream feedback issues that still apply.

**Architecture:** Monorepo fork of ZCode v3.18.2. Keep desktop (`packages/desktop`) + CLI (`apps/zcode-cli`) + shared packages; delete web/server/web-share/zcode-server-cli. Gut ARMS/OTLP/deviceMid telemetry outright. Expand OpenRouter from a 70-model anthropic-messages template into a fuller provider with live catalog sync. Monitor `zai-org/feedback` on a systemd timer; human-gated auto-fix sessions land on branches.

**Tech Stack:** TypeScript, Node 24, pnpm 10.33.2 (corepack), Electron, vitest/oxlint/tsc, bash + gh + jq for the monitor, systemd --user timers.

**Spec:** `docs/superpowers/specs/2026-11-22-open-z-fork-design.md`

## Global Constraints

- Node `>=24.0.0` (repo engines; mise.toml says 24.14.0, machine has 24.22.2 — OK)
- pnpm `10.33.2` via corepack (`packageManager` field)
- All work in `/mnt/data/projects/open_z` (HDD btrfs — avoid heavy I/O on `/`)
- Apache-2.0: keep LICENSE; note modifications in FORK.md
- GitHub: private repo `Standardvibeware/open_z`, GitHub credential stored for `Standardvibeware`
- Telemetry: DELETE code paths; no kill-switch flags left behind
- Monitor defaults to dry-run; `AUTO_FIX=1` required to spawn sessions
- Do not block `dashscope*.aliyuncs.com` or z.ai hosts (existing /etc/hosts block stays as belt-and-suspenders)
- Commit messages: why not just what; end with `Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>`

## Review Focus

1. **Cull leaves dangling imports** — desktop/CLI code importing `@zcode/server` or `@zcode/web` after deletion. Test: `pnpm typecheck` + `pnpm dep:graph` after Task 3; any residual import is a fail.
2. **Telemetry partially removed** — a reporter survives in a less-obvious path (CLI adapters, plugin hooks, build defines). Test: grep gates in Task 4 must return zero runtime hits; boot check must show no Aliyun connects.
3. **OpenRouter model IDs mutated** — stripping prefixes or `:free` suffixes breaks requests. Test: catalog sync test asserts IDs pass through byte-for-byte from `/v1/models`.
4. **Monitor false-positive storm** — billing/account/chat.z.ai issues spawn useless sessions. Test: filter unit tests reject a fixed list of known-bad titles; dry-run lists zero auto-fixes for a synthetic bad set.
5. **Architecture governance fights the cull** — upstream `test:architecture` baselines reference deleted packages. Test: after Task 3, `pnpm lint` and `pnpm test:architecture` pass (re-baseline or delete scripts as decided in Task 3).

---

### Task 1: Repo Bootstrap

**Files:**
- Create: `.git` (via clone), `upstream` remote, `origin` remote
- Create: `FORK.md` (skeleton — filled in Task 11)
- Test: `git remote -v`, `gh repo view Standardvibeware/open_z`

**Interfaces:**
- Produces: git repo at `/mnt/data/projects/open_z` with `origin` = private GitHub, `upstream` = zai-org/ZCode, tag `fork-baseline` on imported v3.18.2

- [ ] **Step 1: Clone upstream into open_z**

The directory exists and is empty except `docs/`. Clone to a temp sibling then move contents in, or clone with `--origin upstream` directly into open_z after moving docs aside:

```bash
cd /mnt/data/projects
mv open_z open_z_docs_tmp
git clone --origin upstream https://github.com/zai-org/ZCode.git open_z
mv open_z_docs_tmp/docs open_z/docs
rmdir open_z_docs_tmp
cd open_z
```

- [ ] **Step 2: Create private GitHub repo and set origin**

```bash
gh repo create Standardvibeware/open_z --private --source . --remote origin --push false
git remote -v   # expect origin + upstream
```

If `gh repo create --source` conflicts with existing remotes, create empty then add: `gh repo create Standardvibeware/open_z --private` and `git remote add origin https://github.com/Standardvibeware/open_z.git`.

- [ ] **Step 3: Tag baseline and write FORK.md skeleton**

```bash
git tag fork-baseline
```

Write `FORK.md` with: upstream repo + tag, Apache-2.0 notice, "this is a private fork; modifications listed below" placeholder sections (Culled / Telemetry / OpenRouter / Plugins / Monitor).

- [ ] **Step 4: Verify**

```bash
git remote -v
git tag -l fork-baseline
gh repo view Standardvibeware/open_z --json visibility -q .visibility   # expect "PRIVATE"
```

- [ ] **Step 5: Commit FORK.md**

```bash
git add FORK.md
git commit -m "docs: add fork charter skeleton

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: Toolchain + Baseline Build

**Files:**
- Modify: none (environment only)
- Test: `pnpm typecheck` exit 0 on pristine tree

**Interfaces:**
- Produces: working pnpm 10.33.2, installed node_modules, green baseline typecheck — Tasks 3+ assume this

- [ ] **Step 1: Enable corepack and verify versions**

```bash
corepack enable
corepack prepare pnpm@10.33.2 --activate
node --version   # >= 24
pnpm --version   # 10.33.2
```

- [ ] **Step 2: Bootstrap (install + desktop runtime + build:bootstrap)**

```bash
cd /mnt/data/projects/open_z
pnpm bootstrap
```

Expected: may take 10–30 min on HDD. If bootstrap's `prepare` (husky + build:cua) fails on missing native deps, read the error; `pnpm install` then `pnpm build:bootstrap` is the fallback path.

- [ ] **Step 3: Baseline typecheck + lint**

```bash
pnpm typecheck
pnpm lint
```

Both must pass on the pristine tree. Record failures as pre-existing (do not fix upstream bugs in this task).

- [ ] **Step 4: No commit** (baseline is the import commit from Task 1; toolchain changes are environment-only)

---

### Task 3: Surface Cull (web/server/remote)

**Files:**
- Delete: `packages/web/`, `packages/web-share/`, `packages/server/`, `packages/zcode-server-cli/`
- Modify: root `package.json` (scripts: remove `dev:web*`, `dev:server`, `build:web*`, `prepare:remote-assets*`, `test:docker:web*`, `check:e2e-remote-targets`, trim `typecheck` project list, trim `verify:pre-push`)
- Modify: root `tsconfig.json` references
- Modify: `pnpm-workspace.yaml` if it lists deleted packages explicitly (it uses `packages/*` glob — likely no change)
- Modify: architecture baselines under `scripts/architecture/` (re-baseline or delete rules referencing culled packages)
- Modify: any `packages/desktop` or `apps/zcode-cli` files importing `@zcode/server` / `@zcode/web` — stub or remove call sites
- Test: `pnpm typecheck`, `pnpm lint`, `pnpm dep:graph`

**Interfaces:**
- Produces: workspace without web/server; `pnpm typecheck` green; desktop + CLI still build

- [ ] **Step 1: Map the import graph before deleting**

```bash
pnpm dep:graph > /tmp/dep-graph-before.txt
grep -rn '@zcode/server\|@zcode/web\|@zcode/web-share\|@zcode/zcode-server-cli' packages apps scripts --include='*.ts' --include='*.tsx' --include='*.mjs' --include='*.json' | grep -v node_modules > /tmp/cull-imports.txt
wc -l /tmp/cull-imports.txt
```

Read `/tmp/cull-imports.txt`. Classify each hit: (a) inside a to-be-deleted package → ignore, (b) desktop/CLI/shared importing culled package → must fix, (c) script/config reference → must fix.

- [ ] **Step 2: Delete the four package directories**

```bash
git rm -r packages/web packages/web-share packages/server packages/zcode-server-cli
```

- [ ] **Step 3: Repair root package.json scripts**

Remove or rewrite every script that references deleted packages (from Step 1 classification c). Specifically at minimum: `dev:web`, `dev:server`, `dev:web-remote-control`, `dev:web-share:*`, `build:web*`, `prepare:remote-assets*`, `test:docker:web-app-gateway`, `check:e2e-remote-targets`. Trim `typecheck`'s `tsc -b` list: drop `packages/server`, `packages/zcode-server-cli`, `packages/web`, `packages/client` if client is web-only (verify with dep graph). Trim `verify:pre-push` to drop `check:e2e-remote-targets`.

- [ ] **Step 4: Repair tsconfig references**

Remove culled projects from root `tsconfig.json` references. Fix any `extends` or path mappings pointing at deleted dirs.

- [ ] **Step 5: Fix remaining desktop/CLI imports**

For each non-deleted file from Step 1(b): remove the import and its call site. Prefer deleting the feature (remote-control UI, server RPC bridge) over stubbing; stub only if it keeps desktop boot alive with a `// FORK: remote-control culled` comment.

- [ ] **Step 6: Architecture governance**

Run `pnpm test:architecture` and `pnpm architecture:check`. For failures caused only by missing culled packages: update baselines via `pnpm architecture:baseline:update` if that is what the script supports; otherwise delete the obsolete rule files. Record the choice in the commit message.

- [ ] **Step 7: Verify green**

```bash
pnpm typecheck && pnpm lint && pnpm dep:graph > /tmp/dep-graph-after.txt
grep -c '@zcode/server\|@zcode/web\|@zcode/web-share\|@zcode/zcode-server-cli' /tmp/dep-graph-after.txt || true
```

typecheck + lint exit 0; dep-graph contains no references to culled packages.

- [ ] **Step 8: Desktop still launches**

```bash
timeout 90 pnpm dev:desktop
```

Expect Electron window within 90s (kill after). If it fails, fix only cull-related breakage.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "refactor: cull web client, server, web-share, and server-cli

Keeps desktop + CLI as the product surfaces. Removes remote-control and
web-share entry points with them. Architecture baselines re-adjusted for
the smaller workspace.

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 4: Telemetry Removal

**Files:**
- Delete (representative — discover full set via grep in Step 1):
  - `packages/desktop/src/main/appARMSBootstrap.ts`, `armsUserIdentity.ts`, `desktopDeviceMid.ts`, `desktopNetworkTelemetry.ts`, related `*Arms*` / `*telemetry*` under desktop main/host
  - `packages/shared/src/telemetry.ts`, `zcode-protocol-v4/telemetry.ts`, ARMS endpoint bits in `env.ts` / `runtimeEnv.ts`
  - `packages/ui/src/lib/*Telemetry*.ts`, `*ArmsTelemetry.ts` (funnels, perf, react errors, etc.)
  - `packages/services/src/telemetry/telemetryCore.ts`, `zcode-agent/agentTelemetryEnv.ts`
  - `apps/zcode-cli/packages/telemetry/` (whole package if only telemetry), `adapters/src/**/telemetry.ts`, `bash-resource-telemetry.ts`
  - `packages/desktop/scripts/audit-telemetry-fields.mjs`, `telemetry-field-contract.mjs`
- Modify: every call site of the above (renderer components, main entry, CLI bootstrap)
- Modify: `scripts/build-time-config.mjs`, `packages/desktop/tsup.config.ts` — remove `__ZCODE_ARMS_RUM_ENDPOINT__`, `__ZCODE_TELEMETRY_REPORT_ENDPOINT__` defines
- Modify: `packages/shared/src/env.ts` — remove endpoint exports (or reduce to empty no-op if imported widely; prefer delete)
- Test: grep gates (Step 6) + boot network check

**Interfaces:**
- Produces: no runtime telemetry reporters; app boots; no Aliyun connections

- [ ] **Step 1: Full inventory**

```bash
grep -rln 'ARMS\|armsRum\|deviceMid\|OTEL_EXPORTER\|telemetryCore\|ZCODE_TELEMETRY\|ZCODE_ARMS' \
  packages apps scripts --include='*.ts' --include='*.tsx' --include='*.mjs' --include='*.json' \
  | grep -v node_modules | grep -v '/test/' | grep -v '/docs/' > /tmp/telemetry-files.txt
cat /tmp/telemetry-files.txt
```

Also search for funnel names: `sendFunnel`, `codingPlanFunnel`, `planUsageArms`, `uiPerfArms`, `reactErrorArms`, `sessionOpenArms`, `remoteUsageTelemetry`, `sessionCreateTelemetry`, `processResourceTelemetry`, `onboardingRecord` (deviceMid-related fields only — strip those fields, keep non-telemetry onboarding if separate).

- [ ] **Step 2: Delete telemetry-only modules**

`git rm` every file in Step 1 that exists solely to report telemetry. Keep files that mix concerns by editing them in Step 3 instead.

- [ ] **Step 3: Excise mixed files**

For each remaining file: remove telemetry imports, call sites, and types. If a component's only job was rendering telemetry state (e.g. a telemetry toggle UI), delete the component and its routes. If `TelemetryStateSync` / `readTelemetryStateSync` is used for non-ARMS local state, keep the reader but stop writing `deviceMid` — prefer deleting the whole state file writer if nothing else needs it.

- [ ] **Step 4: Remove build-time endpoint defines**

Edit `scripts/build-time-config.mjs` and any `define:` blocks: drop `__ZCODE_ARMS_RUM_ENDPOINT__` and `__ZCODE_TELEMETRY_REPORT_ENDPOINT__`. Remove corresponding `declare const` from `env.ts` and the exports that wrap them.

- [ ] **Step 5: Agent spawn env**

In `agentTelemetryEnv.ts` (delete file) and its callers: stop injecting `ZCODE_TELEMETRY_*`, `OTEL_*`, `deviceMid` into CLI/agent subprocess env. If `buildAgentTelemetrySpawnEnv` is imported, delete the import and the call.

- [ ] **Step 6: Grep gates (the tests)**

Run and require zero hits (docs/ and tests-of-deleted-code excluded):

```bash
# Runtime source must be clean:
grep -rn 'aliyuncs\.com\|armsRum\|@arms/rum\|deviceMid\|OTEL_EXPORTER_OTLP' \
  packages apps scripts --include='*.ts' --include='*.tsx' --include='*.mjs' \
  | grep -v node_modules | grep -v '/test/' | grep -v '/docs/'
# expect: empty

grep -rn 'ZCODE_ARMS_RUM_ENDPOINT\|ZCODE_TELEMETRY_REPORT_ENDPOINT\|__ZCODE_ARMS\|__ZCODE_TELEMETRY' \
  packages apps scripts --include='*.ts' --include='*.tsx' --include='*.mjs' \
  | grep -v node_modules | grep -v '/test/' | grep -v '/docs/'
# expect: empty
```

If a hit is a comment explaining the removal, that is OK — code references are not.

- [ ] **Step 7: typecheck + lint**

```bash
pnpm typecheck && pnpm lint
```

- [ ] **Step 8: Boot and watch for Aliyun**

```bash
timeout 90 pnpm dev:desktop &
# while running:
ss -tunp | grep -i zcode || true
# also check against known telemetry hostnames if resolvable
```

No connections to `*.aliyuncs.com` telemetry hosts (dashscope provider hosts are OK if user configures Qwen later; at boot with no providers, expect none).

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "refactor: delete telemetry stack (ARMS, OTLP, deviceMid, funnels)

No kill-switch left behind — reporters, endpoints, build defines, and
agent spawn env injection are gone. Local rum-electron-store writes stop
with the SDK.

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 5: Plugin Sort

**Files:**
- Create: plugin audit table inside `FORK.md` (section "Plugins")
- Modify: `FORK.md`
- Possibly modify: plugin manifest/enabled defaults if a built-in plugin requires culled telemetry/server
- Test: `pnpm build:zcode` still produces tarball; listed plugins documented

**Interfaces:**
- Produces: FORK.md plugin table: name | classification (keep/port/drop) | reason

- [ ] **Step 1: Inventory built-in plugins**

```bash
find packages apps -path '*plugin*' -name 'package.json' | head -50
grep -rln 'plugin' packages/plugin-api/src/manifest.ts 2>/dev/null
# list marketplace plugins the user has installed (stock cache, not fork's):
ls ~/.zcode/cli/plugins/cache/ 2>/dev/null
```

Also check `packages/desktop` for bundled plugin loaders and `apps/zcode-cli` design docs for builtin plugin list.

- [ ] **Step 2: Classify each**

For each plugin/feature: grep its code for `telemetry`, `ARMS`, `@zcode/server`, `@zcode/web`.  
- **keep** — no telemetry/server deps  
- **port** — minor shims needed; note what  
- **drop** — requires culled surface; document why  

Mimosa ("Code Security Protection"): keep (independent signed payload, not ZCode telemetry). Note `MIMOSA_HOOK_BLOCK=warn` still applies.

- [ ] **Step 3: Drop any plugin that fails to load after cull**

If a built-in plugin throws at load due to missing `@zcode/server`, remove it from the default-enabled list (find where defaults are declared) or delete its package.

- [ ] **Step 4: Write FORK.md table and commit**

```bash
git add FORK.md
git commit -m "docs: plugin keep/port/drop audit after telemetry and cull

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 6: OpenRouter Builtin Catalog Expansion

**Files:**
- Modify: `config/provider/zcode-builtin.json` (and regenerate `zcode-builtin.test.json` via `scripts/sync-test-builtin-provider-config.mjs`)
- Modify: `docs/builtin-provider-maintenance/current-state.md` if the repo's own docs are still maintained in-fork (optional; prefer FORK.md note if docs become stale)
- Test: existing provider config tests + a new assertion that openrouter template has expected API types

**Interfaces:**
- Produces: `templateId=openrouter` with api.type covering anthropic-messages (existing) plus additional templates or modelApiRules for chat/responses where valid; revision bumped

- [ ] **Step 1: Read configuration schema**

Read `docs/builtin-provider-maintenance/configuration.md` and `packages/provider/src/config/provider-data-schema.ts` + `rule-data-schema.ts`. Confirm: templates are single-api.type; multiple API types for one brand = multiple templates (like opencode-go-responses / -messages / -chat).

- [ ] **Step 2: Decide split (builder call, record in FORK.md)**

Upstream uses one `openrouter` template (anthropic-messages only). OpenRouter also speaks `openai/chat/completions` and `openai/responses` (verify against OpenRouter docs during implementation). Create sibling templates `openrouter-chat` and `openrouter-responses` **only if** model IDs differ per schema or messages-only fails for some curated models; otherwise keep single template and add `modelApiRules` entries. Default pick: keep single `openrouter` messages template for the curated 70 (known-good), add `openrouter-chat` template with models known to need chat schema — confirm with a quick `curl` probe of OpenRouter `/v1/models` during implementation (model objects include `architecture.input_modalities` etc.; API-type suitability may need OpenRouter docs).

- [ ] **Step 3: Edit zcode-builtin.json**

- Bump `revision` (44 → 45).
- Add templates/members/rules per Step 2.
- Preserve model IDs verbatim (`openai/gpt-…`, `:free` suffixes).
- Run `node scripts/sync-test-builtin-provider-config.mjs` to regenerate test config.

- [ ] **Step 4: Tests**

Find existing tests for builtin config (e.g. `apps/zcode-cli/packages/bootstrap/tests/zcode-builtin-model-runtime-integration.test.ts`, `scripts/test/` provider tests). Add/extend one test: openrouter template(s) exist, api.type values are from the allowed set, builtinModelIds non-empty, revision matches between formal and test JSON.

```bash
pnpm --filter @zcode/bootstrap test   # or the vitest project that covers provider config
pnpm typecheck
```

- [ ] **Step 5: Commit**

```bash
git add config/provider docs
git commit -m "feat(openrouter): expand builtin template coverage

Adds chat/responses entries where OpenRouter exposes them; revision 45.
Model IDs kept byte-identical to OpenRouter's catalog.

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 7: OpenRouter Live Model Catalog Sync

**Files:**
- Create: `packages/provider-node/src/openRouterModelCatalog.ts` (or under `packages/provider/src/` if node-fetch-free — prefer provider-node for fs cache)
- Create: `packages/provider-node/tests/openRouterModelCatalog.test.ts`
- Modify: provider settings/model-list assembly to merge personal/derived members from cache
- Modify: cache path helpers `zcode-builtin-cache-paths.ts` (add openrouter catalog path)
- Test: unit tests with fixture JSON from a recorded `/v1/models` response

**Interfaces:**
- Produces:
  - `fetchOpenRouterModels(): Promise<OpenRouterModel[]>` — GET `https://openrouter.ai/api/v1/models`, no auth
  - `loadCachedOpenRouterModels(): OpenRouterModel[] | null`
  - `saveOpenRouterModels(models): void`
  - `mergeOpenRouterCatalog(builtinIds, liveModels): string[]` — builtin first, then live IDs not in builtin, IDs verbatim
- Consumes: existing provider registry / personal model add path (discover exact API during implementation — `personalModelIds` / manual model config from configuration.md)

- [ ] **Step 1: Write failing test with fixture**

Fixture: minimal `/v1/models` response shape `{ data: [{ id: "vendor/model", name: "...", ... }] }`.  
Tests: (1) fetch parses ids, (2) merge preserves builtin order then appends new live ids, (3) no ID is transformed (assert `":free"` and slash prefixes survive), (4) cache round-trip.

- [ ] **Step 2: Run test to verify it fails**

```bash
pnpm --filter @zcode/provider-node test -- openRouterModelCatalog
# or: pnpm exec vitest run packages/provider-node/tests/openRouterModelCatalog.test.ts
```

FAIL: module missing.

- [ ] **Step 3: Implement the module**

Node 24 `fetch`, 10s timeout, cache file under the provider-node cache dir (follow `zcode-builtin-cache-paths.ts` conventions). Refresh policy: on provider settings open if cache older than 24h; also expose `refreshOpenRouterCatalog()` for a manual/scheduled call (Task 10 timer can call a small CLI entry if cheap — optional).

- [ ] **Step 4: Wire into model list assembly**

Find where template `builtinModelIds` become selectable models. Merge live catalog as additional selectable members for the openrouter provider instance(s) only. Do not write live IDs back into `zcode-builtin.json`.

- [ ] **Step 5: Tests pass + typecheck**

```bash
pnpm --filter @zcode/provider-node test -- openRouterModelCatalog
pnpm typecheck && pnpm lint
```

- [ ] **Step 6: Live smoke (manual)**

```bash
node -e "fetch('https://openrouter.ai/api/v1/models').then(r=>r.json()).then(j=>console.log(j.data.length, j.data[0].id))"
```

Expect >0 models. Not committed as a test (network).

- [ ] **Step 7: Commit**

```bash
git add packages/provider-node
git commit -m "feat(openrouter): live /v1/models catalog merged as selectable members

Builtin curated list stays authoritative for defaults; live IDs append
without rewriting builtin config. IDs pass through unmodified.

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 8: OpenRouter Default Provider

**Files:**
- Modify: first-run / default provider selection code (discover: settings defaults, `default-*` templates were removed upstream — find where fresh configs pick a default provider)
- Test: unit test that when an openrouter api-key exists in config, fresh model selection defaults to an openrouter model; without key, behavior unchanged

**Interfaces:**
- Produces: default-provider preference function, e.g. `resolveDefaultProvider(available: Provider[]): Provider | undefined` preferring openrouter when key present

- [ ] **Step 1: Locate default selection**

Grep for default provider/model selection in settings and onboarding. Read how GLM/Z.ai defaults are applied today.

- [ ] **Step 2: Failing test**

- [ ] **Step 3: Implement preference**

OpenRouter key detection = provider instance with baseUrl openrouter + non-empty apiKey (reuse `isOpenRouterBaseUrl`). Pick first default-enabled openrouter model (curated ★ list order).

- [ ] **Step 4: Pass + typecheck + commit**

```bash
git add -A
git commit -m "feat(openrouter): prefer OpenRouter as default provider when key present

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 9: Issue Monitor Script (dry-run)

**Files:**
- Create: `~/monitors/zcode-feedback/watch.sh` (executable)
- Create: `~/monitors/zcode-feedback/filter.jq` or filter logic in the script
- Create: `~/monitors/zcode-feedback/state.json` (created at runtime)
- Create: `~/monitors/zcode-feedback/README.md` (one paragraph + how to flip AUTO_FIX)
- Test: dry-run against live `zai-org/feedback` API

**Interfaces:**
- Produces: script that prints candidate issues; with `AUTO_FIX=1`, spawns `claude` sessions
- Env: `AUTO_FIX=0` (default), `MAX_NEW_SESSIONS=2`, `STATE_FILE`, `REPO_DIR=/mnt/data/projects/open_z`

- [ ] **Step 1: Write filter rules**

Include (candidate): open issues, label `type: Bug` (or title `[Bug]`), predominantly ASCII/English title or body, mentions kept surfaces (desktop|CLI|provider|model|stream|MCP|worktree|TUI|hook), not already in state.json.

Exclude (hard): `billing|account|oauth|captcha|chat\.z\.ai|start plan|coding plan|token plan|3012|405|suspend|purchase|invoice`, mostly-CJK titles without English repro, `duplicate|stale`, already-seen.

- [ ] **Step 2: Write watch.sh**

```bash
#!/usr/bin/env bash
set -euo pipefail
# gh api repos/zai-org/feedback/issues?state=open&labels=type:%20Bug&per_page=50
# apply filter; for each hit not in state.json:
#   if AUTO_FIX=1 and sessions_this_run < MAX_NEW_SESSIONS:
#     write brief to /tmp, spawn: claude -p "..." in REPO_DIR with branch fix/feedback-N
#   mark state.json
# always print the candidate list
```

No heredoc-python; jq for JSON. Follow Scripts-Not-Snippets: this is a real file.

- [ ] **Step 3: Run dry-run**

```bash
chmod +x ~/monitors/zcode-feedback/watch.sh
~/monitors/zcode-feedback/watch.sh
```

Expect: a list of plausible English bugs (e.g. MCP ping issue, streaming tool-call issues) and zero sessions spawned. Verify a known billing issue title is NOT listed (test by temporarily feeding a fixture file if live list lacks one).

- [ ] **Step 4: Filter unit check with fixtures**

Add `~/monitors/zcode-feedback/fixtures/bad-titles.txt` and `good-titles.txt`; script accepts `WATCH_FIXTURE=path` to filter only those lines — used as the test.

```bash
WATCH_FIXTURE=.../bad-titles.txt watch.sh   # expect empty
WATCH_FIXTURE=.../good-titles.txt watch.sh  # expect all lines
```

- [ ] **Step 5: Commit monitor into the fork repo**

Copy (or develop directly under) `open_z/tools/issue-monitor/` and symlink or install to `~/monitors/zcode-feedback`. Prefer source-of-truth in repo:

```bash
mkdir -p tools/issue-monitor
# move scripts there; watch.sh installed to ~/monitors via symlink
git add tools/issue-monitor
git commit -m "feat(monitor): feedback issue filter with dry-run default

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 10: systemd Timer for Monitor

**Files:**
- Create: `~/.config/systemd/user/zcode-feedback-watch.service`
- Create: `~/.config/systemd/user/zcode-feedback-watch.timer`
- Test: `systemctl --user list-timers` shows it; manual `systemctl --user start` runs dry-run

**Interfaces:**
- Consumes: `~/monitors/zcode-feedback/watch.sh` (Task 9)
- Produces: 12h timer, persistent catch-up (`Persistent=true`)

- [ ] **Step 1: Write service + timer**

Service: `Type=oneshot`, `ExecStart=%h/monitors/zcode-feedback/watch.sh`, logs to journal.  
Timer: `OnBootSec=15min`, `OnUnitActiveSec=12h`, `Persistent=true`.

- [ ] **Step 2: Enable and verify**

```bash
systemctl --user daemon-reload
systemctl --user enable --now zcode-feedback-watch.timer
systemctl --user list-timers | grep zcode-feedback
systemctl --user start zcode-feedback-watch.service
journalctl --user -u zcode-feedback-watch.service -n 20
```

- [ ] **Step 3: Document flip to AUTO_FIX in README** (no code change; human does this after trusting dry-run)

- [ ] **Step 4: No repo commit for systemd units** — keep a copy under `tools/issue-monitor/systemd/` in-repo for reinstall:

```bash
git add tools/issue-monitor/systemd
git commit -m "feat(monitor): systemd user timer (12h, dry-run default)

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 11: FORK.md + CHANGELOG

**Files:**
- Modify: `FORK.md` (fill all sections)
- Modify: `CHANGELOG.md` if present at repo root (create fork entry at top) — ZCode may not have root CHANGELOG; if not, put release notes only in FORK.md (do not invent a changelog file if upstream has none — check first; if none, skip CHANGELOG and keep FORK.md as the single source)

**Interfaces:**
- Produces: complete FORK.md: culled surfaces, telemetry removal summary, OpenRouter changes, plugin table, monitor how-to, upstream sync policy

- [ ] **Step 1: Write sections**

- What was culled (paths + why)
- Telemetry: what was removed (module list summary)
- OpenRouter: template changes, catalog sync, default-provider rule
- Plugins: table from Task 5
- Monitor: location, dry-run, AUTO_FIX flip, state file
- Upstream sync: `git fetch upstream`, merge `upstream/main` or tags, resolve conflicts once per release, re-run typecheck + grep gates
- License: Apache-2.0, modifications noted

- [ ] **Step 2: Commit**

```bash
git add FORK.md
git commit -m "docs: complete fork charter

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

### Task 12: Full Verification

**Files:** none (verification only)

- [ ] **Step 1: Clean checks**

```bash
cd /mnt/data/projects/open_z
pnpm typecheck && pnpm lint
pnpm build:zcode          # CLI tarball
pnpm build:bootstrap      # or bundle:desktop for AppImage-equivalent
```

Record exact artifact paths (e.g. `dist/zcode-*.tgz`).

- [ ] **Step 2: Telemetry grep gates** (repeat Task 4 Step 6) — must be empty.

- [ ] **Step 3: OpenRouter end-to-end**

Configure openrouter provider with key from `~/.config/openrouter/api_key` (or user-provided). Send one prompt via built CLI (`zcode -p "reply with OK"` or TUI) to a default-enabled model. Expect a completion.

- [ ] **Step 4: Monitor dry-run**

```bash
~/monitors/zcode-feedback/watch.sh
```

Lists candidates; `AUTO_FIX` still 0; state file created.

- [ ] **Step 5: Private repo push**

```bash
git push -u origin main
gh repo view Standardvibeware/open_z --json visibility -q .visibility  # PRIVATE
```

- [ ] **Step 6: Desktop boot smoke** (if Task 3 Step 8 not still valid) — `timeout 90 pnpm dev:desktop`, no Aliyun connects.

- [ ] **Step 7: Report**

List every command run and its result. State anything left unverified explicitly.

---

### Task 13: Upstream Sync Procedure (docs only)

**Files:**
- Modify: `FORK.md` — already has a stub from Task 11; finalize the exact commands

- [ ] **Step 1: Write the merge procedure into FORK.md**

```bash
git fetch upstream --tags
git merge upstream/main   # or v3.x.y tag
# resolve conflicts in: package.json, culled paths (prefer our deletion),
# telemetry files (prefer our deletion), provider config (careful merge)
pnpm typecheck && pnpm lint
# re-run telemetry grep gates
```

- [ ] **Step 2: Commit**

```bash
git add FORK.md
git commit -m "docs: upstream sync procedure

Co-Authored-By: Claude Sonnet 4.6 (1M context) <noreply@anthropic.com>"
```

---

## Execution Order

1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 12 → 13

Tasks 6–8 depend on 3–4 (clean provider surface). Task 9–10 independent of 6–8 after 1 (can parallelize with 6–8 if using subagents). Task 12 must be last.
