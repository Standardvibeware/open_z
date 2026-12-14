#!/usr/bin/env bash
# Install the repo copy of the monitor as ~/monitors/zcode-feedback and enable
# the 12-hour user timer. Re-run after changing the units.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$(cd "$HERE/.." && pwd)"
MONITOR_DIR="$HOME/monitors/zcode-feedback"
UNIT_DIR="$HOME/.config/systemd/user"

mkdir -p "$HOME/monitors" "$UNIT_DIR"

if [[ -e "$MONITOR_DIR" && ! -L "$MONITOR_DIR" ]]; then
  echo "refusing to replace non-symlink $MONITOR_DIR" >&2
  exit 1
fi
ln -sfn "$SOURCE_DIR" "$MONITOR_DIR"

install -m 0644 "$HERE/zcode-feedback-watch.service" "$UNIT_DIR/"
install -m 0644 "$HERE/zcode-feedback-watch.timer" "$UNIT_DIR/"

systemctl --user daemon-reload
systemctl --user enable --now zcode-feedback-watch.timer
systemctl --user list-timers zcode-feedback-watch.timer --no-pager
