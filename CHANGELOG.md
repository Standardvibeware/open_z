# open_z CHANGELOG

## 2026-12-16 — v4.2.10 worktree tasks on Git < 2.36

- Published `v4.2.10-open_z` (release id `486859728`, tag/commit `3afbcc7c`): Linux AppImage `Open.Z.Code-4.2.10-linux-x86_64.AppImage` (`244,796,425` bytes, sha256 `1ee1b55173c41f140cef971e47d4fd050ea574e2d3641ff23d3d2b73f80422d1`) + `.sha256` uploaded; release workflow run `50129926373` dispatched for macOS/Windows assets and combined `SHA256SUMS`.
- Fixed managed worktree detection on Git versions that reject `git worktree list --porcelain -z` (`unknown switch 'z'`, e.g. Git 2.34 on lan-124): `readWorktreeListPorcelain` now falls back to line-delimited `git worktree list --porcelain` output. Previously every managed worktree resolved as missing, so new worktree tasks showed the read-only “workspace directory does not exist…” notice and the worktree inventory was empty. Updated `docs/git/worktree.md` §6.5 and added a unit test simulating the unsupported `-z` flag.
- Reduced the fork's notification-only GitHub update poll from 15 minutes to hourly (`FORK_UPDATE_POLL_INTERVAL_MS = 60 * 60 * 1000`); the startup check and manual Help → Check for updates remain unchanged. Updated `FORK.md` and `autoUpdater.ts`.
- Version bump to 4.2.10.

## 2026-12-16 — v4.2.9 help menu fork links + stale workspace read-only fix

- Published `v4.2.9-open_z` (release id `485422945`, tag/commit `fc3f3ce1`): Linux AppImage `Open.Z.Code-4.2.9-linux-x86_64.AppImage` (`244,796,441` bytes, sha256 `5cad8118565ee0d344ca07cdc050ecf1548b4acbb8a2c3d803d17e27d298bf83`) + `.sha256` uploaded; release workflow run `49898474223` dispatched for macOS/Windows assets and combined `SHA256SUMS`. Added explicit project-rule authorization for publishing on `Standardvibeware/open_z` in `AGENTS.md`.
- Published `v4.2.8-open_z` earlier the same day (release id `485212503`, tag/commit `a9ffd68e`): Linux AppImage `Open.Z.Code-4.2.8-linux-x86_64.AppImage` (`244,801,483` bytes, sha256 `fb0cba777b54a3b85221d591cfc211a8e5ca4058031a31d46ac80231a643fa39`) plus `.sha256`, combined `SHA256SUMS`, and macOS/Windows dmg/zip/exe assets from workflow run `49863492162` (completed success). Repository `Standardvibeware/open_z` became public; enabled GitHub Private vulnerability reporting (`PUT/GET /repos/Standardvibeware/open_z/private-vulnerability-reporting` → enabled true).
- Version bump to 4.2.9.
- **Help menu fork links** — `packages/ui/src/lib/productDocs.ts` now exports fork docs/issues/security URLs; `Product docs` is a submenu with `Open Z Code docs` (`https://github.com/Standardvibeware/open_z#readme`) and `ZCode docs (z.ai)` (`https://zcode.z.ai/docs`); `Report an issue` opens `https://github.com/Standardvibeware/open_z/issues/new?labels=bug`; `Report a vulnerability` always opens `https://github.com/Standardvibeware/open_z/security/advisories/new` (no longer reads `zsrc` config; `hooks/useVulnerabilityReportUrl.ts` deleted); `Request a feature` opens `https://github.com/Standardvibeware/open_z/issues/new?labels=enhancement`; User community, preinstalled tools, export logs, resource manager, check for updates, About unchanged. Updated `helpMenuActions`, `WorkspaceHelpMenuButton`, `WindowsCaptionMenuButton`, `App.tsx` quickpick docs target, all 10 locale files (`workspaceHeader.help.openZCodeDocs` / `upstreamDocs`), specs and E2E tests (`help-menu-about`, `help-report-vulnerability`, `feedback-upload-privacy`).
- **Stale workspace read-only clearing** — when a startup-unavailable local workspace tab was reused by explicitly reopening the folder or creating a new task after the directory became available, `addTab` kept `availability: "unavailable-local-directory"` and the composer kept showing “The workspace directory does not exist…”. `useRootWorkspaceActions.ts` (`handleSelectProject`, `startNewTaskFromActiveWorkspace`) and `useConversationWorkspaceActions.ts` now pass `availability: "available"` after Host verification (`saveProject` / `prepareSession`), so the read-only notice clears without restart. Updated `docs/project-primary-root-availability.md` and extended `conversation-session-unavailable-project-draft.test.ts`. Verified with isolated packaged-app Playwright repro before/after; typecheck, E2E typecheck, lint, format passed; E2E suite not run.

## 2026-12-16 — v4.2.8 fix composer model menu crash on open

- Fixed the composer provider/model dropdown crash reported on v4.2.7 (`MenuItem` must be used within `Menu`, shown by the "This section ran into a problem" error boundary): the v4.2.5 default-model footer actions were passed into `ModelConfigSelect`, whose composer branch renders inside a `Popover` but still rendered the shared `DropdownMenu` footer list (`DropdownMenuItem`/`DropdownMenuSeparator`) without a Radix Menu context. Composer footer actions now render only as plain buttons in the provider footer; the `DropdownMenu` footer list is limited to non-composer selectors, and leading-item separators no longer use `DropdownMenu` primitives in composer mode.
- Added E2E regression coverage in `conversation-session-v4-composer-toolbar.test.ts` and documented the Popover/Menu constraint in `docs/ui/project-model-assignments.md`.
- Version bump to 4.2.8.

## 2026-12-15 — v4.2.7 public-readiness: branding, sanitization, E2E root, release workflow

- Replaced upstream ZCode icon/logo assets and inline SVG marks with an original Open Z Code "OZ" mark across app icons, README, startup/about/wordmark components, Windows/Linux/macOS packaging assets, and Chrome extension icons.
- Changed bundle identifiers from upstream `dev.zcode.app` / `cn.aminer.zcode` to `io.github.standardvibeware.openzcode` (+ `.preview`, `.development`, `.finder-open-workflow`).
- Sanitized private-repo/operator wording across READMEs, FORK, About-tab translations, autoUpdater error text, docs and CHANGELOG; added non-affiliation/trademark disclaimers. Untracked internal continuity/planning notes and removed references to them.
- Migrated E2E tests/fixtures from home `~/.zcode` to `~/.open-z-code` while preserving workspace `<workspace>/.zcode` project config paths (~250 files); updated path helpers, wdio config, remote fixture paths, and path-sensitive unit tests.
- Parameterized `.github/workflows/release-desktop.yml` with a required `tag` input, pinned actions to commit SHAs, normalized per-asset checksum filenames to GitHub asset names, and used the input tag for uploads/downloads in both build and checksums jobs.
- TruffleHog 3.100.1 full git-history scan: 0 verified secrets; 70 unverified hits were test/example patterns and third-party inventory false positives.
- Purged old releases/tags (`v4.2.0`–`v4.2.5`), keeping only `v4.2.6` (now superseded by v4.2.7). Version bump to 4.2.7 across `package.json` and `package-lock.json`.

## 2026-12-15 — v4.2.6 Apache-2.0 packaging and modification-notice compliance

- Desktop packages now stage `LICENSE` and `NOTICE.md` alongside `THIRD-PARTY-NOTICES.md` and Electron/Chromium notices (Apache-2.0 §§4(a)/(d)).
- Restored `NOTICE.md` byte-identical to upstream `zai-org/ZCode` v4.2.0 (reverted the fork's README-link edit).
- Added a dated fork-modification notice (`Modified by the Open Z Code fork (open_z) from upstream ZCode on YYYY-MM-DD; see FORK.md.`) to the commentable upstream files modified by the fork; non-commentable JSON/lock files are listed with dates in `FORK.md`.
- Updated `FORK.md` License section; engineering suite remains 175 files / 1102 tests passed, 26 skipped.
- Release assets: Linux `Open.Z.Code-4.2.6-linux-x86_64.AppImage` published (`245329062` bytes, sha256 `c48fa2adaa2ebca31acef403a89b1bb0e1575b5bee218b39db597e5d5186bfdc`) plus `.sha256` and combined `SHA256SUMS` (digest `d31406232580946ea74a0ea167b5b531b472ba4aa19330280349a6a65469c9c7`); verified packaged `resources/LICENSE` and `resources/NOTICE.md` match root hashes. macOS/Windows GitHub Actions run `49714587496` failed before starting jobs.

## 2026-12-15 — v4.2.5 per-project and global default model assignments

- Added host-owned per-project default model assignments (`AppSettings.projectModelAssignments`, keyed by `workspaceIdentity?.trim() || workspacePath`) with `ModelSelection` values. `ModelSelectionService` resolves the workspace assignment for `getView` requests, validates it against the current provider registry, and exposes `setProjectDefaultSelection` / `setGlobalDefaultSelection`.
- New task draft precedence: explicit project default → per-project composer Recent → global configured default → registry fallback. Invalid/unavailable project assignments fall back and surface `projectDefaultIssue` instead of blocking drafts. Existing sessions/drafts keep their own model.
- Composer model menu footer now offers **Set as project default**, **Clear project default**, **Set as global default**, and **Clear global default** actions with localized toasts; shows “Project default model is unavailable; using a fallback.” or “Using project default model” status.
- Spec added at `docs/ui/project-model-assignments.md`; regression tests added in `packages/provider/tests/model-selection-config.test.ts` and `packages/services/test/modelSelectionProjectAssignments.test.ts`. Engineering suite: 175 passed / 3 skipped files, 1102 passed / 26 skipped tests.
- Release assets: Linux `Open.Z.Code-4.2.5-linux-x86_64.AppImage` published (`245315531` bytes, sha256 `b9dba33275078ccedcd4d2cc8ad48384e9402f7b842ddc2d28efadc5ed64dc5a`) plus `.sha256` and combined `SHA256SUMS` (digest `6ca15c4ccf0f831604c5a3cb1408a113443642a386ee4ba1247f25cbd97f2c2a`); macOS/Windows GitHub Actions jobs failed before starting (run `49706470213`) so those assets are not present.

## 2026-12-15 — v4.2.4 fix migration discovery for skills and MCP servers

- MCP migration sources now include Claude Code global `~/.claude.json` `mcpServers` and legacy ZCode `~/.zcode/cli/config.json` (`mcp.servers`, new `zcodeMcpJson` source format). Previously Claude global MCP servers living in `~/.claude.json` and legacy ZCode servers were invisible to Migration, yielding zero MCP discoveries on machines that had them.
- Skills, commands, and plugins discovery now includes legacy ZCode sources (`~/.zcode/skills`, `~/.zcode/commands`, `~/.zcode/plugins`; global-only because workspace `.zcode/...` is already the import target) and shared `.agents/skills` / `.agents/commands`. Previously only third-party agent directories (Claude/Codex/etc.) were scanned, so skills present only in legacy ZCode or `.agents` were missed.
- Migration selection UI now keeps discovered sources/items that already exist in the import target visible as disabled rows with their skip-reason label (`Directory exists` / `Name exists` / `Server exists`), instead of filtering them out and showing the misleading “No skills/MCP servers found in this scope” empty state.
- Added engineering regression test `packages/services/test/settingsSyncExternalSources.test.ts` covering legacy ZCode/shared skills and commands plus Claude `.claude.json`/legacy ZCode MCP servers. Engineering suite: 174 passed / 3 skipped files, 1098 passed / 26 skipped tests.
- Updated `docs/ui/onboarding-migration-flow.md` and the migration E2E target assertion to `.open-z-code/skills`.
- Fixed Settings → Data sync / Remote devices missing the **Connect remote device** and add-connection actions: the desktop renderer now passes `allowRemoteWorkspace` to `Root`, and the standalone Settings page receives `onOpenRemoteWorkspace` so the connection dialog is available. Data Sync still shows the **Migrate data** button (import from other AI tools); Data Sync’s device list/empty state now offers the connection flow required by `docs/remote/data-sync.md`.
- Added a dedicated **Settings → About** tab (`docs/ui/settings-about.md`) with the app version, original z.ai ZCode and Open Z Code GitHub repository/release-notes links, and a **How to contribute** section with a copyable LLM prompt plus issue and pull-request links. Removed the duplicate Version card from Settings → General (the `settings.version` search entry now targets About).
- Release assets: Linux `Open.Z.Code-4.2.4-linux-x86_64.AppImage` published (`245316052` bytes, sha256 `0acea69bd00e521d1a4bc968b6691a13273e874a8a7175a7c48a2a70d1b43ec7`) plus `.sha256` and combined `SHA256SUMS` (digest `fb83bbaf946b3808d8a0b8d519a98e32d0b116f943184b9d9c70d2d724a5ab25`); macOS/Windows GitHub Actions jobs failed before starting (run `49698436342`) so those assets are not present.

## 2026-12-15 — v4.2.3 fix agent startup when file watchers are exhausted

- Root cause of `ZCode agent transport closed: stdout_closed` / `ZCode Protocol client is disposed` on plugin store, hooks, and other agent-backed actions: on a test Linux machine the user inotify watch limit was exhausted (`ENOSPC: System limit for number of file watchers reached`). `NodeZCodeBuiltinProviderConfigSource.read()` aborted before writing the Active builtin provider config because `fs.watch()` threw; the host then passed a nonexistent Active path to spawned agent CLIs, whose startup failed with `Bundled 与 Active ZCode Built-in Release 均不可用` and exited with code 1. Every agent-backed RPC then failed with the closed transport errors.
- Fixes: `NodeZCodeBuiltinProviderConfigSource.#ensureWatcher` treats watcher creation failure as non-fatal (Active materialization continues; hot-reload is simply unavailable); `#readAndMaterializeLocked` reads the existing Active file for signature comparison even when `bundledAuthoritative` is enabled, preventing an endless rewrite/watch loop; Desktop host spawn env now also passes `ZCODE_BUILTIN_PROVIDER_BUNDLED_CONFIG_FILE` so CLI agents can fall back to the bundled provider config if the Active cache is missing.
- Added engineering regression test `packages/provider-node/tests/zcode-builtin-provider-config-source.test.ts` simulating `fs.watch` ENOSPC and verifying the Active cache is still materialized. Engineering suite: 173 passed / 3 skipped files, 1096 passed / 26 skipped tests.
- The startup splash and Settings → General now display the installed app version (`ZCODE_VERSION`, matching the AppImage/package version), including a searchable Settings version row and localized labels across all 10 locales.
- Release assets: Linux `Open Z Code-4.2.3-linux-x86_64.AppImage` published (sha256 `943cef7a2ea553ebf4cade4cc6ac837bcc45972a36db567874a904f0adfb08b3`); macOS/Windows GitHub Actions jobs failed before starting (runs `49679741190`, `49683182523`) so those assets are not present on v4.2.3.

## 2026-12-15 — v4.2.2 onboarding back/details and provider filters

- Onboarding migration wizard: added a `Back` button on the `Migration` step (disabled while running; after completion it resets the execution result and returns to the previous selection step so re-entering reruns with updated selections). Added a `Details` button with failure count on the completed result step and a details dialog listing stage/affected item/reason for session failures, AGENTS.md/settings failures, workspace-required failures, and fatal migration errors. Settings-sync skill/command/plugin/MCP result items now carry `errorMessage`. Updated `docs/ui/onboarding-migration-flow.md` and E2E migration-entry assertions.
- Provider selection text filters: added search box to the Composer provider panel (`composer-provider-search`) filtering provider name/access badge with `ArrowDown` focus, clear button, and empty state; added search box to the Settings `Add provider` template picker (`model-provider-template-search`) filtering localized template names and templateIds while preserving group order/sections. Added i18n keys across all 10 locales and updated model-select/provider configuration docs.
- Bumped root `package.json`, `package-lock.json`, and release workflow tag to `4.2.2`; fixed `package-lock.json` root version, which had lagged at 4.2.0 after the 4.2.1 bump.
- Committed `b7b2cc24` on `main`, pushed to `Standardvibeware/open_z`; created tag `v4.2.2-open_z` and GitHub release id `483991076` (`open_z v4.2.2`). Workflow run `49666393727` built all four macOS/Windows jobs successfully (`macos-arm64`, `macos-x64`, `windows-arm64`, `windows-x64`); checksums job failed again, so combined `SHA256SUMS` was uploaded via `/tmp/finalize_release_422.mjs` (digest `0eb0481c720a218f0dd41dd967a2887d41c543c59140b7705520d01b3e7346ef`). Linux AppImage `Open.Z.Code-4.2.2-linux-x86_64.AppImage` uploaded (sha256 `916192a59364309fd90b9464b7c452074ad3a875e217bf5cc24babd123bc794a`).

## 2026-12-15 — v4.2.1 release published

- Bumped root `package.json` version to `4.2.1`; updated `.github/workflows/release-desktop.yml` to check out and upload to `v4.2.1-open_z`.
- Committed `600e9be4` (`feat: isolate fork data and notify GitHub releases instead of z.ai updates`) on `main` and pushed to `Standardvibeware/open_z`; created tag `v4.2.1-open_z` and GitHub release id `483733073` (`open_z v4.2.1`).
- Built and uploaded Linux AppImage `Open.Z.Code-4.2.1-linux-x86_64.AppImage` (sha256 `2ea641d4695fc2b4f2d114bef746626e630e25700b7e684791cf391eeb185443`) plus `.sha256`.
- Workflow run `49621854213` built windows-x64/windows-arm64/macos-x64 successfully; `macos-arm64` (`macos-26`) was cancelled while queued twice with no runner assigned. Switched arm64 job to `macos-15` in commit `af561c40`; replacement workflow run `49633852793` succeeded for all four build jobs (`macos-arm64`, `macos-x64`, `windows-arm64`, `windows-x64`). Its checksums job failed because no `SHA256SUMS` asset existed yet; fixed workflow checksum step to tolerate a missing `SHA256SUMS` (commit pending).
- Finalized release `v4.2.1-open_z` manually: all 7 `Open.Z.Code-4.2.1-*` assets present with per-asset `.sha256` plus combined `SHA256SUMS` (digest `98e735535fd6f8375ad8346b9f7f0817853c0bb52b29c1c683babc82fae0b750`).
- Continuity notes committed as `d93d3bbc` and pushed to `main`.

## 2026-12-15 — Fork-isolated data root and GitHub release update notifications

- Moved all user-level fork data from `~/.zcode` to `~/.open-z-code` (shared constant `OPEN_Z_DATA_DIR_NAME`), covering desktop `v2/`, CLI `cli/`, credentials, logs, tasks/session DBs, skills/commands/plugins, workflows, memories, worktrees, remote prompt attachments, docs and i18n strings. Workspace-local project config remains `<workspace>/.zcode/`. This prevents a fork install from reading upstream ZCode cached credentials/sessions (the old login-screen issue) or sharing its caches.
- Replaced upstream z.ai auto-update with notification-only GitHub Releases checks (`OPEN_Z_UPDATE_NOTIFICATION_ONLY = true`): electron-updater and z.ai manifest/CDN download paths are never initialized, the z.ai force-update startup gate is skipped, and the updater checks `Standardvibeware/open_z` releases instead. A newer release shows the existing update indicator/menu/dialog with release notes and a "View release" button that opens the GitHub release page (no download/install). Private-repo access uses `ZCODE_UPDATE_GITHUB_TOKEN` or `~/.open-z-code/update-github-token`.
- Updated data-directory/storage/tmpdir specs and build-time capability docs; verified typecheck, lint (0 errors), architecture checks, `verify:desktop` boot gate (`.open-z-code/workspace/default` + splash), and engineering tests (1095 passed / 26 skipped).

## 2026-12-14 — Open Z Code Rust port evaluation and provider smoke

- Configured scratch Open Z test data (`~/.zcode-open-z-test`) with `opencode-go` / `opencode-go-chat` (`deepseek-v4.1-flash`, reasoning high) and verified CLI prompt `OK`.
- Ran 10 incremental Rust port tasks on branch `eval/rust-gnu` of `Standardvibeware/open_z`: hello, echo, cat, wc, head, factor, sort, calculator, tr, checkers. All **10/10 passed**; total eval usage **466,548 / 1,000,000 tokens** (including initial 31,799 smoke). Task 10 needed one compile-fix retry. Branch was pushed after each passing task; results in `/mnt/data/projects/open_z_eval/results/` (latest branch commit `b8fa048`).
- Provider credential smoke tests recorded in eval branch `results/providers.md`: OpenRouter chat/messages/responses all pass; z.ai paths reach provider but return 429 quota/balance errors; 1min.ai custom OpenAI-compatible provider (`https://api.1min.ai/openai/v1`, `gpt-4o-mini`) passes with core tools but returns 400 when 159 tools exceed its 128-item array limit.

## 2026-12-14 — Release workflow completed and checksums finalized

- GitHub Actions run `49439553079` succeeded for all matrix jobs: `macos-arm64`, `macos-x64`, `windows-arm64`, `windows-x64`, and checksums.
- Release `v4.2.0-open_z` now includes all desktop assets: `Open.Z.Code-4.2.0-linux-x86_64.AppImage`, `Open.Z.Code-4.2.0-mac-arm64.dmg/.zip`, `Open.Z.Code-4.2.0-mac-x64.dmg/.zip`, `Open.Z.Code-4.2.0-win-arm64.exe`, `Open.Z.Code-4.2.0-win-x64.exe`, per-asset `.sha256` files, and finalized `SHA256SUMS` with hashes matching the actual dotted GitHub asset names (Linux splash-enabled hash `b72dee90dc1d1dcc99fabc9573df8b10202ce4411d0d2ae620e6e91df081e867`).
- Updated release body with all assets and unsigned-build notes.

## 2026-12-14 — GitHub release and desktop release workflow

- Published GitHub Release `v4.2.0-open_z` (`open_z v4.2.0`, release id `482461465`) on `Standardvibeware/open_z`; tag `v4.2.0-open_z` was moved to `b41081c3`.
- Added `.github/workflows/release-desktop.yml` (`workflow_dispatch`, contents: write): builds macOS arm64 (`macos-26`), macOS x64 (`macos-15-intel`), Windows x64/arm64 (`windows-2022`), uploads DMG/ZIP/EXE assets, then merges per-asset checksums into `SHA256SUMS`.
- Fixed clean-clone/CI bootstrap build by declaring `@zcode/telemetry` as a workspace dependency of `@zcode/bootstrap` and updating `pnpm-lock.yaml` (`5314f986`); local stale node_modules symlink had hidden the missing dependency.
- Fixed Windows native-search extraction to use `C:\Windows\System32\tar.exe` (bsdtar) before PowerShell `Expand-Archive` (`d2d4216e`); hardened macOS packaging with Spotlight indexing disabled and `macos-15-intel` for x64 after `hdiutil couldn't eject` busy failures (`49432631648`).
- Uploaded splash-enabled Linux AppImage `Open.Z.Code-4.2.0-linux-x86_64.AppImage` (sha256 `b72dee90dc1d1dcc99fabc9573df8b10202ce4411d0d2ae620e6e91df081e867`) to the release. GitHub converts spaces in asset names to dots on upload; `SHA256SUMS` still needs final merge with the actual asset names after workflow run `49439553079` completes.
- Earlier release workflow run `49432631648` result before fixes: `macos-arm64` succeeded; Windows x64/arm64 failed at native-search extraction; `macos-x64` failed at DMG creation (busy `hdiutil` eject). Latest workflow run `49439553079` was in progress when continuity notes were written.
- Installed local Fedora package `mingw64-gcc-c++` for cross-building the Windows runtime host; local Windows bundle still fails at `prepare:preinstalled-entry-shim` (CMake requires MSVC), so Windows installers are built by native GitHub runners. Local Linux bundle still exits non-zero at `.deb` fpm Ruby `libcrypt.so.1` after producing the AppImage.

## 2026-12-14 — Open Z Code app name and direct startup

- Renamed desktop product identity and visible app branding from `ZCode` to `Open Z Code` (Preview/Dev variants: `Open Z Code Preview` / `Open Z Code Dev`) across product metadata, window titles, About/menus/tray labels, alert text, accessibility labels, and app-name locale strings.
- Replaced the forced intro login gate with a closable `StartupSplash` shown only when no account and no usable provider are configured. It shows the app name, a Settings → Model Provider instruction, a very brief recent-changes list, and Open Settings/Continue actions; login/API-key entry remains available from Settings independently of model selection.
- Fixed Windows native-search ZIP extraction to use system `bsdtar.exe` when available (PowerShell `Expand-Archive` overload failure on runners); hardened macOS release packaging with Spotlight indexing disabled during DMG creation and `macos-15-intel` for x64 builds.

## 2026-12-14 — README aligned with base ZCode presentation

- Replaced the custom open_z SVG banner and shields.io badges with the upstream ZCode centered logo header (`public/logo/icons/1024x1024.png`), plain metadata line, compact navigation, and language switch; removed `docs/assets/readme-banner.svg`.
- Kept the fork-specific provider catalog, component map, configuration/packaging, verification, and documentation sections in both `README.md` and `README.zh-CN.md`.

## 2026-12-14 — repository moved to Standardvibeware account

- Created repository `Standardvibeware/open_z` and switched `origin` from a mistakenly created temporary remote.
- Updated clone URL and repository references in READMEs, and repository docs to the Standardvibeware URL.
- Configured a repo-local credential helper for the Standardvibeware GitHub account.

## 2026-12-14 — README refresh

- Made `README.md` the English primary GitHub README with a custom `docs/assets/readme-banner.svg` hero, technology/provider badges, accurate fork positioning, provider catalog (revision 56, 52 templates), Mermaid component map, repository map, configuration/packaging commands, verification gates, and documentation index.
- Moved the Chinese README to `README.zh-CN.md`, removed the redundant `README.en.md`, and updated the `NOTICE.md` link.

## 2026-12-14 — local Ollama provider template (provider config rev 56)

- Added the `ollama-local` template (`Ollama (Local)`) at `http://127.0.0.1:11434/v1` with an empty built-in model list, so users add their locally pulled Ollama model tags in provider settings or edit the base URL for a remote Ollama server. The provider schema requires a nonblank API key; enter the conventional placeholder `ollama` when creating the provider (template config cannot carry an API key).
- Bumped bundled provider config to revision 56 (52 templates); extended the bootstrap provider-template test to cover the local template, schema validation of both built-in configs, and formal/test parity.

## 2026-12-14 — common provider templates (provider config rev 55)

- Added thirteen API-key provider templates to `config/provider/zcode-builtin.json` and `.test.json` (revision 54 → 55, 39 → 51 templates, 571 template model rules): Groq, Mistral, Together AI, Fireworks AI, Cerebras, Perplexity, Cohere, DeepInfra, Hugging Face, Ollama Cloud, NVIDIA NIM, Novita AI, and Vercel AI Gateway. All use `openai-chat-completions` with verified base URLs, curated models.dev membership/metadata (85 explicit rules), conservative reasoning maps, and disabled native JSON Schema output.
- Extended `apps/zcode-cli/packages/bootstrap/tests/openrouter-builtin-templates.test.ts` to verify common provider endpoints, member counts, enabled counts, explicit rules, and formal/test parity at revision 55. Updated `FORK.md` and added a fork note to `docs/builtin-provider-maintenance/current-state.md`.
- Azure OpenAI, Amazon Bedrock, Google Vertex and local Ollama/LM Studio remain custom-provider configurations because they need deployment names or non-API-key cloud credentials.

## 2026-12-14 — cleanup pass + E2E telemetry pruning

- Deleted orphan `packages/share-ui` (1,783 files / 17 MB) and refreshed generated indexes: `pnpm-lock.yaml` (`pnpm install`), `dependency-graph.mmd` (`pnpm dep:graph`), `third-party/inventory.json` entry.
- Removed pure no-op UI telemetry modules + call sites: `promptTemplateTelemetry`, `reactErrorArmsTelemetry`, `sessionCreateTelemetry`, `uiPerfArmsTelemetry`, `launchToInputReport`, `useOnboardingTelemetry`, `useSessionOpenArmsTelemetry`, `useSessionSubscriptionErrorTelemetry`, `offPeakTelemetry`, `automationTelemetry`; dropped corresponding imports, effects, hook calls, and lint-unnecessary dependencies (`SessionPane`, `ConversationComposer` supervisor shell retained; rationale in FORK.md). Removed unused `host/fork/detectEnv.ts` deletion was reverted because a test helper imports it; both copies documented in FORK.md.
- Trimmed `packages/shared/src/telemetry.ts` to `sanitizeTelemetrySkillName` only and deleted unused `telemetryRedaction.ts`; removed dead `HostResponseTypes.NetworkTelemetryBatch` + `hostNetworkTelemetryBatchResponseSchema` from shared channels/validation.
- Cleaned architecture policy: removed obsolete conversation-telemetry/host resource telemetry exceptions, dropped deleted path from locales exception, corrected Task 4 residue reason wording; added FORK.md sections for vendored desktop helpers and retained shims.
- Docs sweep: rewrote `README.md`/`README.en.md` development/CLI/packaging/config sections for the fork (no Web mode / `dev:web` / `build:zcode`; actual CLI build commands); added `<!-- FORK(open_z) culled-surface notice -->` banner to 135 upstream docs referencing culled packages/commands or telemetry APIs; extended `scripts/check-stale-doc-phrases.mjs` with removed-package/command/telemetry patterns (unmarked current docs fail, marked historical docs exempt) and excluded fork design/plan docs.
- E2E telemetry pruning: deleted telemetry-only specs/fixtures/helpers (`conversation-session-telemetry-*`, `windows-runtime-quit-telemetry`, `login-result-telemetry*`, `conversation-telemetry-parity-capture.ts`, `login-result-telemetry.ts`, parity/field-contract `.d.mts`, matching fixture JSONs); pruned `/event/report` assertions from six shared specs (`rewind-files`, `permission`, `sendnow`, `tool-input-validation`, workflow amend/stop); removed marketing rewards no-op `assertAppReportHeaders` helper and retitled confirm-event tests; removed login-result-* references from OAuth fixture.
- Hardened pre-push verification: added `pnpm typecheck` and `pnpm verify:desktop` (production desktop build + isolated Xvfb boot/renderer check via `scripts/check-desktop-boot.mjs`) to `verify:pre-push`; documented `pnpm verify:pre-push`/`verify:desktop`.
- Verification after cleanup: typecheck 0, lint 0 errors (554 warnings, down from 556), full engineering 172 passed / 3 skipped (1095 tests), `pnpm verify:desktop` PASS (build 25.4s + renderer mounted 16.1s), e2e smoke PASS on idle retry, OpenRouter DeepSeek CLI e2e `OK`, monitor filter 5/5, telemetry grep gates 0/0, architecture changed+full 0, docs stale phrases check pass (2375 files), db schema check pass.

## 2026-12-14

- Synced fork from upstream ZCode v3.18.2 to **v4.2.0** (`9289fa31`; follow-ups `e3cbdf71`, `cd234842`, `a5ea18c1`), pushed to `origin/main`.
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

- 2026-11-22 → 2026-12-11: Tasks 1–4 of fork plan completed (repo bootstrap, toolchain, surface cull, telemetry removal).
