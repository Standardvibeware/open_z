# open_z TODO (open items only)

- (2026-12-14) **Activate issue-monitor systemd timer** — blocked by auto-mode permission classifier (Unauthorized Persistence). Units/installer committed at `tools/issue-monitor/systemd/install-systemd.sh`. Next step: user approves/run installer (`systemctl --user daemon-reload && systemctl --user enable --now zcode-feedback-watch.timer`), verify `systemctl --user list-timers | grep zcode-feedback`, run dry-run service once. Keep `AUTO_FIX=0` until dry-run trusted.
- (2026-12-14) **Whole-branch independent review** — deferred due DeepSeek-only constraint; controller verification completed for v4.2.0 merge + cleanup pass.
- (2026-12-14) Optional: refresh plugin audit table in `FORK.md` for upstream v4.2.0 plugin surface changes (current table from v3.18.2 audit).
