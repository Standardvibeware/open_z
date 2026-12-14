# open_z LESSONS (append-only)

## [2026-12-14] jq Oniguruma regex mangled issue titles
Symptom: Monitor dry-run listed titles with most letters stripped (e.g. `1782  w ...`).
Root cause: `gsub("[\\u0000-\\u0008...\\u007f]"; "")` in jq/Oniguruma matched printable letters instead of only controls.
Fix: Use `gsub("[[:cntrl:]]"; "")`; added a fixture with an embedded `\007` asserting the title survives intact.
Prevent: Test regex helpers with a printable-string fixture, not only expected empty results.

## [2026-12-14] CLI --prompt crashed: `this.port.startTurn is not a function`
Symptom: Built CLI failed every prompt turn with TypeError in `RuntimeTelemetryFacade.turn()`.
Root cause: Task 4 telemetry removal returned `{} as AgentExecutionTelemetryPort` for the disabled telemetry port; any method call threw.
Fix: Implemented complete no-op writer objects for `AgentExecutionTelemetryPort` + `ModelExecutionTelemetryPort` in `apps/zcode-cli/packages/telemetry/src/index.ts`; rebuilt package dist before CLI bundle.
Prevent: When hiding a removed subsystem behind a shim, implement the full interface (no empty casts). Rebuild workspace dist packages before CLI bundle and run a live `--prompt` smoke.

## [2026-12-14] Remote built-in provider refresh overwrote fork provider config
Symptom: Fresh CLI/desktop active cache updated to upstream revision 52 containing excluded vendor template entries and only one OpenRouter template, silently undoing fork config changes.
Root cause: CLI/desktop still wired `zcodeBuiltinRemote`/`EndpointScopedZCodeBuiltinSource.fetchRelease`, and source selection preferred higher Active revision over bundled config.
Fix: Disabled remote built-in refresh in CLI + desktop; added `bundledAuthoritative`/`zcodeBuiltinBundledAuthoritative` so bundled release wins and overwrites Active cache.
Prevent: After any upstream sync, verify fresh scratch-home active `zcode-builtin.json` revision/content (expected rev 55, no excluded vendor template, 3 OpenRouter templates, Google and common provider templates present).

## [2026-12-14] Partial-clone fetch broke upstream merge
Symptom: `git merge upstream/main` failed `fatal: remote error: upload-pack: not our ref ...` / `could not fetch ... from promisor remote`; worktree left with 132 deleted files.
Root cause: `git fetch --filter=blob:none upstream main` set `remote.upstream.promisor=true` / `partialclonefilter=blob:none`; missing blobs could not be fetched during merge.
Fix: `git restore .`; unset both upstream promisor config keys; `git fetch --refetch --no-filter --no-tags upstream main`; merge succeeded.
Prevent: Never use `--filter=blob:none` on this repo's upstream remote.

## [2026-12-14] Stale workspace dist made bootstrap tsc fail after merge
Symptom: Direct `tsc -p apps/zcode-cli/packages/bootstrap/tsconfig.json` reported missing new upstream types (`builtInModelInheritParent`, `createDynamicMcpConfigSource`, etc.).
Root cause: Workspace packages export `dist/`; upstream source was newer than prebuilt dist.
Fix: Run `node scripts/build-desktop-agent-cli.mjs` (or build affected packages) before building CLI/testing; `pnpm --filter @zcode/cli build` then succeeded (30.7 MB bundle).
Prevent: Rebuild dist after upstream merges before CLI build/e2e.

## [2026-12-14] E2E smoke `toBeDisplayed` timing flake under HDD load
Symptom: Desktop E2E smoke fails `v4-session-pane-workspace-main` "not displayed" after first/second attempt; DOM probe shows pane visible 926x742 with display flex.
Root cause: Timing flake when machine is busy (HDD build/background load); helper returns before WebDriver visibility settles; known from prior session too.
Fix/Verification: Run when machine is idle; retry once. On idle machine the unmodified smoke test passed (7.8s test).
Prevent: Avoid running smoke concurrently with builds; treat repeated failures on idle machine as real and inspect DOM/screenshot.

## [2026-12-14] Default model selection needs reasoningLevel for DeepSeek
Symptom: CLI e2e said "Select a model before sending a message" even with defaultModelSelection set.
Root cause: `deepseek/deepseek-v4.1-flash` requires `options.reasoningLevel`; missing option made selection invalid and fell back to first model (MiniMax). Personal provider rule also needs `config.group: "standard-personal"` to resolve from template.
Fix: Configured scratch provider rule with group + enabled model rule + default selection with `{reasoningLevel:"high"}`.
Prevent: For OpenRouter CLI e2e keep the full selection with reasoningLevel and verify `runtime_config.completed` model log.

## [2026-12-14] Cleanup docs sweep and stale doc checker
Symptom: 135 upstream docs still described removed packages (`packages/web|server|web-share|zcode-server-cli`), removed commands (`dev:web`, `build:zcode`), and removed telemetry APIs; stale-phrase check only knew old phrase-list regressions.
Fix: Rewrote README front sections for fork commands, added a machine-detectable `<!-- FORK(open_z) culled-surface notice -->` banner to historical docs, and extended `scripts/check-stale-doc-phrases.mjs` with culled-surface patterns exempting marked historical docs (fork design/plan docs excluded).
Prevent: New or edited current docs must not mention culled packages/commands/telemetry APIs unless marked as historical; run `pnpm docs:stale-phrases:check` before push.

## [2026-12-14] E2E telemetry capture assertions after telemetry removal
Symptom: Upstream v4.2.0 E2E specs imported restored `conversation-telemetry-parity-capture` helper and asserted `/event/report` payloads that no longer exist; telemetry-only pending specs/fixtures also remained.
Fix: Deleted telemetry-only specs/fixtures/helpers, pruned report assertions from shared specs keeping their UI/file/network behavior checks, removed marketing no-op helper and retitled confirm-event tests, removed login-result spec refs from OAuth fixture.
Prevent: When a feature stack is removed, audit E2E assertions and fixtures alongside runtime code; keep helper manifests/typechecks green and retry smoke only when idle.

## [2026-12-14] Pre-push renderer hole and build-info quirk
Symptom: `verify:pre-push` ran lint/architecture/engineering but no typecheck/desktop build/boot gate; after dev boot `pnpm typecheck` fails TS6305 from stale app-navigation tsbuildinfo.
Fix: Added `pnpm typecheck` and `pnpm verify:desktop` (production build + `scripts/check-desktop-boot.mjs` isolated Xvfb boot/renderer gate) to `verify:pre-push`; repair command `pnpm exec tsc -b packages/desktop/tsconfig.app-navigation.json --force` documented.
Prevent: Run `pnpm verify:desktop` or full `pnpm verify:pre-push` before pushing desktop/UI changes; keep boot gate after typecheck in pre-push order.
