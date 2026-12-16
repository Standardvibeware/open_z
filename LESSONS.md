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
Prevent: After any upstream sync, verify fresh scratch-home active `zcode-builtin.json` revision/content (expected rev 56, no excluded vendor template, 3 OpenRouter templates, Google and common provider templates present).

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

## [2026-12-14] Clean-clone bootstrap failed on missing @zcode/telemetry
Symptom: CI `pnpm bootstrap` failed building `@zcode/bootstrap` with TS2307 `Cannot find module '@zcode/telemetry'`; local builds passed because a stale workspace symlink existed in `apps/zcode-cli/packages/bootstrap/node_modules/@zcode`.
Root cause: Fork's bootstrap package imports `@zcode/telemetry` but did not declare it in `package.json`; local node_modules happened to retain an old symlink from before the telemetry shim, while `pnpm install` on a clean runner only links declared dependencies.
Fix: Added `"@zcode/telemetry": "workspace:*"` to `apps/zcode-cli/packages/bootstrap/package.json` and regenerated `pnpm-lock.yaml` (`5314f986`).
Prevent: Verify clean checkout with `pnpm install --frozen-lockfile` / CI before trusting local workspace builds; never rely on stale node_modules symlinks for workspace dependencies.

## [2026-12-14] Windows native-search extraction failed in PowerShell Expand-Archive
Symptom: Both Windows release jobs failed `prepare:runtime-assets:prepare:native-search` with `Failed to locate ugrep.exe in extracted archive` and PowerShell `Cannot find an overload for "ExtractToDirectory" and the argument count: "3"`.
Root cause: `scripts/prebuilt-binary-extract.mjs` called `powershell.exe Expand-Archive -Force`; the runner's PowerShell module/API combination lacks the 3-arg `ZipFileExtensions::ExtractToDirectory` overload used by `-Force`, so extraction produced nothing.
Fix: Prefer Windows system `C:\Windows\System32\tar.exe -xf archive -C extractDir` (bsdtar supports zip) when present; keep PowerShell as fallback.
Prevent: For Windows archive extraction in CI prefer bsdtar `System32\tar.exe`; test the prepare step on native Windows runner, not only Linux.

## [2026-12-14] macOS x64 DMG build failed with hdiutil unable to eject
Symptom: Workflow `49432631648` macos-x64 job failed at dmgbuild: `hdiutil: couldn't eject "disk4" - Resource busy`; macos-arm64 succeeded.
Root cause: macOS CI disk image detach busy condition (Spotlight indexing/runner I/O) during DMG creation on `macos-26-intel`.
Fix: Added workflow step `sudo mdutil -a -i off || true` for macOS jobs and switched x64 runner to `macos-15-intel`; subsequent run `49439553079` launched.
Prevent: Disable Spotlight indexing before macOS DMG packaging on CI; if DMG attach/eject remains flaky, retry failed job or use alternative macOS runner image.

## [2026-12-14] First push to brand-new remote failed pre-push affected-test baseline
Symptom: First push to empty `Standardvibeware/open_z` passed typecheck/lint/docs/architecture/desktop gates then failed `test:engineering:affected --scope push`: `无法解析基线或提交 origin/staging`.
Root cause: First push has no remote SHA; `firstPushBase()` requires `origin/staging` unless `ZCODE_PRE_PUSH_BASE` is set.
Fix: Pushed with `ZCODE_PRE_PUSH_BASE=db2d0a74 git push -u origin main`; repo-local helper selected Standardvibeware credential and push succeeded.
Prevent: On first push to a new remote pass a valid prior commit as `ZCODE_PRE_PUSH_BASE`; after main exists normal push baseline resolves.

## [2026-12-14] Renaming app to spaces broke asset names and checksum expectations
Symptom: Product name `Open Z Code` caused electron-builder artifact files with spaces; GitHub release upload sanitizes asset names by replacing spaces with dots (`Open.Z.Code-4.2.0-linux-x86_64.AppImage`), while `sha256sum` output still names the local spaced file.
Fix: Release asset deletion/upload scripts must use the dotted asset name; final `SHA256SUMS` should be rewritten from actual release asset names.
Prevent: When productName contains spaces, account for GitHub asset-name normalization in workflow upload/checksum merging and user download instructions.

## [2026-12-15] Fork shared upstream ~/.zcode data root and showed stale Z.ai login
Symptom: After adding the Open Z Code splash, launching the new AppImage on lan-124 still showed the Z.ai login options instead of the splash; logs showed `restoreCachedSession restored: zai ...` and BigModel profile refresh failure.
Root cause: The fork still read/wrote the upstream `~/.zcode` user data directory, which already contained a cached November Z.ai session and no usable provider; the splash condition is `!user && !hasUsableProvider`, so a stale cached user prevented it and the expired session landed on the old login screen. Also one launch ran the old `ZCode-3.17.2` AppImage from `~/projects/Downloads`.
Fix: Added `OPEN_Z_DATA_DIR_NAME = ".open-z-code"` and moved all user-level fork data (desktop v2, CLI cli, credentials, logs, DBs, skills/commands/plugins, workflows, worktrees, etc.) to `~/.open-z-code`; workspace-local project config remains `<workspace>/.zcode/`. Snapshot 2026-12-15 `600e9be4`.
Prevent: Never share user-level data roots between upstream and fork; when testing upgrade behavior use an isolated `ZCODE_DATA_BASE_DIR` and verify the actual executable path in logs. (E2E specs still reference `~/.zcode` and need a follow-up update.)

## [2026-12-15] Upstream auto-update/force-update would overwrite fork
Symptom: Stock ZCode auto-updater checks `z.ai` CDN/manifest and can download/install upstream releases; old app on lan-124 also fetched version 4.2.1 from `cdn-zcode.z.ai`. Fork builds could be silently replaced by upstream ZCode.
Root cause: `autoUpdater.ts` defaults to `ManifestUpdateProvider` at `DEFAULT_ZCODE_ENDPOINT_ORIGIN` (`https://zcode.z.ai`), and `index.ts` runs `maybeBlockStartupForForceUpdate` against `/api/v1/client/configs` for production pars.
Fix: `OPEN_Z_UPDATE_NOTIFICATION_ONLY = true`; `initAutoUpdater({ githubNotificationOnly })` bypasses electron-updater entirely, checks `Standardvibeware/open_z` GitHub Releases (global API latest), exposes `update-available` with `notificationOnly` + `releaseUrl`; UI hides download/auto-download/skip and shows **View release** opening the GitHub release page; download/install/force-update paths are blocked and z.ai force-update gate skipped. Deposit token in `ZCODE_UPDATE_GITHUB_TOKEN` or `~/.open-z-code/update-github-token` because the repo is private (anonymous API returns 404).
Prevent: Never ship fork builds with upstream update feed enabled; when testing notification flow remember private GitHub API needs a token, and `app.isPackaged` is false in dev boot so checks are skipped unless `ZCODE_AUTO_UPDATE_DEV=1`.

## [2026-12-15] macos-26 arm64 release job queued forever then cancelled
Symptom: Release workflow `49621854213` macos-arm64 job stayed queued with steps=[]/runner_name="" for 15m and GitHub marked it cancelled; `rerun-failed-jobs` rerun did the same.
Root cause: `macos-26` arm64 hosted runner capacity/label availability was not fulfilling queued jobs on the private repo, while `macos-15-intel`/Windows completed normally. No error annotation was returned.
Fix: Switched the arm64 matrix runner to `macos-15` (GA arm64 label) in commit `af561c40`; replacement workflow run `49633852793` completed macos-arm64 successfully in ~8 min.
Prevent: For GitHub-hosted macOS arm64 on this repo use `macos-15`; if a job ends `cancelled` with no steps/runner, check runner label availability instead of assuming code/build failure. Also note workflow checksums job required an existing SHA256SUMS asset; fixed to tolerate missing file.

## [2026-12-15] Bumping root version missed package-lock.json
Symptom: After bumping root `package.json` to 4.2.1, full engineering suite failed `desktopProductIdentity.test.ts`: `expect(lock.packages[""].version).toBe(version)` with lock 4.2.0.
Root cause: Version manifests include both `package.json` and `package-lock.json` root `version` + `packages[""].version` (the test reads package-lock, not pnpm-lock). The 4.2.1 bump only edited package.json.
Fix: Updated `package-lock.json` root version fields to 4.2.2 along with package.json/workflow; re-ran engineering suite 1095 passed / 26 skipped.
Prevent: When bumping open_z version, update root `package.json`, `package-lock.json` (`version` and `packages[""].version`), and `.github/workflows/release-desktop.yml` tag together; run `pnpm test:engineering` before releasing.

## [2026-12-15] Release workflow checksums job fails on v4.2.2 too
Symptom: All four build jobs succeeded in workflow `49666393727`, but `checksums` job failed at `Merge release SHA256SUMS`; combined checksums missing until manual finalizer upload.
Root cause: Not yet verified from job log (tolerance for missing SHA256SUMS already added in `be9d67aa7`, so another failure exists in download/sort/upload step; need inspect job log next time).
Fix: Ran `/tmp/finalize_release_422.mjs` to compute combined SHA256SUMS from GitHub asset digests and upload it.
Prevent: Inspect checksums job log and fix workflow; keep manual finalize step after every release.

## [2026-12-15] Plugin store / hooks failed with stdout_closed + client disposed on lan-124
Symptom: Every agent-backed action (plugin store, hooks) failed `ZCode agent transport closed: stdout_closed` / `ZCode Protocol client is disposed`; host logs showed spawned `zcode.cjs app-server` exiting code 1 immediately for `/home/default/.open-z-code/plugin-workspace` and shared-local-tasks. CLI log showed `zcode_protocol.startup.failed` `AggregateError: Bundled 与 Active ZCode Built-in Release 均不可用`; active provider cache dirs existed but were empty.
Root cause: lan-124 inotify watcher limit exhausted (`node -e "fs.watch(activeDir)"` → `ENOSPC`). `NodeZCodeBuiltinProviderConfigSource.read()` called `#ensureWatcher()` inside try before `withFileLock`/`#writeActiveLocked`; `fs.watch` ENOSPC threw, catch fell back to reading bundled config without materializing Active. Host passed only the nonexistent Active path to spawned agents (no bundled env), so CLI startup failed. Additionally `bundledAuthoritative` set active=null for selection, so `activeSignature` was always null and watcher events caused an endless Active rewrite/watch loop (observed leftover lock dir in local repro).
Fix: `#ensureWatcher` catches watcher creation errors (hot-reload is optional; Active materialization continues); `#readAndMaterializeLocked` reads existing Active for signature comparison while still ignoring its content for selection; host agent spawn env also sets `ZCODE_BUILTIN_PROVIDER_BUNDLED_CONFIG_FILE`. Regression test mocks `node:fs.watch` ENOSPC and asserts Active materialization. Local rebuilt app repro created Active file and left no lock dir. Released as v4.2.3 Linux AppImage.
Prevent: Do not bundle optional watch setup into the same try block as mandatory materialization; when debugging agent transport closure read CLI jsonl startup error and check OS resource limits (`/proc/sys/fs/inotify/*`, `fs.watch` error) rather than chasing WebSocket disposal symptoms.

## [2026-12-15] Migration found no skills/MCP even though they existed
Symptom: Migration wizard showed empty Skills/MCP steps on local testing despite Claude Code, Codex, `.agents`, and legacy ZCode data existing on the machine.
Root cause: MCP discovery only scanned `~/.claude/settings.json` (Claude Code actually stores global MCP servers in `~/.claude.json`) and never scanned legacy ZCode `~/.zcode/cli/config.json` (`mcp.servers`); skill discovery had no sources for legacy ZCode `~/.zcode/skills` or shared `.agents/skills`. On lan-124 the existing target `~/.open-z-code/skills` already held symlinks from earlier imports, and the UI filtered out skipped-only sources, turning them into the false empty state “No skills found in this scope.”
Fix: Added those sources (including `zcodeMcpJson` format for `mcp.servers`), kept skipped items visible as disabled rows with skip-reason labels, updated `docs/ui/onboarding-migration-flow.md`, and added `packages/services/test/settingsSyncExternalSources.test.ts`. Verified discovery against this machine finds skills from zcode/claudeCode/codexCli/agents and MCP from Claude `.claude.json` + legacy ZCode.
Prevent: MCP config locations are agent-specific; verify actual config file paths (`~/.claude.json` vs `~/.claude/settings.json`) rather than assuming, and never filter skipped discovery rows into a misleading empty state.

## [2026-12-15] Data Sync / Remote devices had no connect/add button
Symptom: Settings → Data sync showed the Migrate data button and empty state but no “Connect remote device” action; Remote devices also lacked add-connection.
Root cause: Desktop renderer mounted `Root` without `allowRemoteWorkspace`, so `RemoteConnectionDialog` was disabled and `onOpenRemoteWorkspace` stayed undefined; standalone SettingsPage (settings-only branch) also omitted `onOpenRemoteWorkspace` from `settingsLayerProps`. The existing Data Sync spec already expected the empty-state connect button.
Fix: Passed `allowRemoteWorkspace` from `packages/desktop/src/renderer/src/main.tsx` and added `onOpenRemoteWorkspace` to `settingsLayerProps` in `Root.tsx`. Confirmed Data Sync's “Migrate data” button is separate and still opens the external-agent import wizard.
Prevent: When a settings page relies on a Root dialog, verify both workspace-open and standalone Settings branches receive the opener; default-false feature flags must be wired by the desktop entrypoint.
