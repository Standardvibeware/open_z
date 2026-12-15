# open_z TODO (open items only)

- (2026-12-14) **Decide cleanup of mistaken `altpersona/open_z` repo** — private repo still exists from wrong-account push; do not delete without explicit user confirmation.
- (2026-12-14) **Activate issue-monitor systemd timer** — blocked earlier by auto-mode permission classifier (Unauthorized Persistence). Units/installer at `tools/issue-monitor/systemd/install-systemd.sh`; next step user runs installer/dry-run (`AUTO_FIX=0`).
- (2026-12-14) **Whole-branch independent review** — deferred due DeepSeek-only constraint; targeted verification completed for v4.2.0 merge + cleanup + app rename/splash/release.
- (2026-12-14) Optional: refresh plugin audit table in `FORK.md` for upstream v4.2.0 plugin surface changes (table from v3.18.2 audit).
- (2026-12-14) Optional: rebuild Linux `.deb`/`.rpm`/pacman artifacts if desired — currently blocked by electron-builder fpm Ruby missing `libcrypt.so.1` on Fedora host (AppImage works).
- (2026-12-14) Optional: update per-asset `.sha256` upload filenames/content to dotted names if workflow is rerun (`gh release upload` outputs spaced local names in checksum text while GitHub stores dots); combined `SHA256SUMS` is correct.
