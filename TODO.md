# open_z TODO (open items only)

- (2026-12-14) **Activate issue-monitor systemd timer** — blocked by auto-mode permission classifier (Unauthorized Persistence). Units/installer are committed at `tools/issue-monitor/systemd/install-systemd.sh`. Next step: user approves/run the installer (`systemctl --user daemon-reload && systemctl --user enable --now zcode-feedback-watch.timer`), verify `systemctl --user list-timers | grep zcode-feedback-watch`, run dry-run service once. `AUTO_FIX=0` stays default until dry-run trusted.
- (2026-12-14) **Remaining deferred cleanup** from `FORK.md`/ledger cleanup-checklist:
  - inert telemetry shims/call sites and CLI observation chain (beyond current no-op shims) — decide keep-documented or excise
  - `packages/share-ui` orphan package (~1783 files) — delete with lockfile update or record keep rationale
  - wider docs sweep for removed web/server/telemetry references (`docs/monitoring/*`, etc.) beyond README banners
  - `verify:pre-push` hardening (add production desktop build/boot gate or fast subset)
- (2026-12-14) **Telemetry-capture E2E assertions**: Upstream v4.2.0 added/updated E2E tests importing restored helper `packages/desktop/test/e2e/helpers/conversation-telemetry-parity-capture.ts` while telemetry reporting is removed. Typecheck is green; these E2E assertions are expected to fail/timeout if run and need pruning or skipping if those specs are promoted/run.
- (2026-12-14) **Whole-branch independent review** deferred (DeepSeek-only session constraint); self/controller verification completed for v4.2.0 merge.
- (2026-12-14) Optional: update plugin audit table in `FORK.md` if upstream v4.2.0 plugin surface changes matter for next release; current audit is from v3.18.2 surface.
