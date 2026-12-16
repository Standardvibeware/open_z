#!/usr/bin/env bash
# Isolated dev boot of the open_z desktop app.
#
# The app reads four environment variables to decide where its data lives. This script points
# all of them at a scratch home, so the fork's dev build never opens the real ~/.zcode data or
# the Electron profile of the stock ZCode app. Same isolation scheme the wdio e2e harness uses.
# The app runs on a throwaway virtual display (Xvfb), so no window shows on the real desktop.
#
#   dev-boot-isolated.sh start                      launch in the background and return at once
#   dev-boot-isolated.sh wait [timeout-seconds]     wait for the renderer page target (default 900s)
#   dev-boot-isolated.sh status                     list CDP page targets
#   dev-boot-isolated.sh stop                       stop every process of this boot
#   dev-boot-isolated.sh log [lines]                tail the boot log (default 60)
#   dev-boot-isolated.sh repair                     run after `stop`, before `pnpm typecheck`
#
# Processes are selected by the marker variable in their environment, so `stop` only ever
# touches processes of this boot. A freshly forked process does not show a variable that was
# exported after its parent started, which is why nothing decides "the boot exited" from a
# single empty scan.
set -euo pipefail

REPO_ROOT="${OPENZ_REPO_ROOT:-/mnt/data/projects/open_z}"
WS="${OPENZ_DEV_BOOT_DIR:-${TMPDIR:-/tmp}/open-z-dev-boot}"
LOG="$WS/logs/dev-boot.log"
MARKER="ZCODE_DESKTOP_APPLICATION_NAME=ZCode OpenZ Check"
CDP="http://127.0.0.1:9229"

export OPENZ_CHECK_HOME="${OPENZ_CHECK_HOME:-/tmp/open-z-check-home}"

boot_pids() {
  local d
  for d in /proc/[0-9]*; do
    [ -r "$d/environ" ] || continue
    if tr '\0' '\n' 2>/dev/null < "$d/environ" | grep -qxF "$MARKER"; then
      echo "${d#/proc/}"
    fi
  done
}

cdp_up() { curl -sf --max-time 2 "$CDP/json/version" > /dev/null 2>&1; }

renderer_targets() {
  curl -sf --max-time 2 "$CDP/json/list" 2>/dev/null |
    jq -c '[.[] | select(.type == "page") | select(.url | startswith("devtools://") | not)]' 2>/dev/null
}

case "${1:-}" in
  start)
    if [ -n "$(boot_pids)" ]; then
      echo "already running: pids $(boot_pids | tr '\n' ' ')" >&2
      exit 1
    fi
    mkdir -p "$OPENZ_CHECK_HOME" "$WS/logs"
    # Keep earlier runs as evidence instead of overwriting them.
    if [ -s "$LOG" ]; then
      mv "$LOG" "$WS/logs/dev-boot-$(date +%Y%m%d-%H%M%S -r "$LOG").log"
    fi
    : > "$LOG"
    export ZCODE_DESKTOP_HOME_DIR="$OPENZ_CHECK_HOME"
    export ZCODE_DATA_BASE_DIR="$OPENZ_CHECK_HOME"
    export ZCODE_DESKTOP_APPLICATION_NAME="ZCode OpenZ Check"
    export ZCODE_DESKTOP_USER_DATA_DIR="$OPENZ_CHECK_HOME/userdata"
    cd "$REPO_ROOT"
    # Xvfb keeps the window off the real desktop; the renderer is inspected over CDP, not by eye.
    setsid nohup xvfb-run -a -s "-screen 0 1600x1000x24" pnpm dev:desktop >> "$LOG" 2>&1 < /dev/null &
    sleep 20
    echo "boot launched; scratch home: $OPENZ_CHECK_HOME; log: $LOG; pids: $(boot_pids | wc -l)"
    ;;
  wait)
    deadline=$((SECONDS + ${2:-900}))
    empty_scans=0
    while [ "$SECONDS" -lt "$deadline" ]; do
      targets="$(renderer_targets || true)"
      if [ -n "$targets" ] && [ "$targets" != "[]" ]; then
        sleep 2
        echo "$targets" | jq -c '.[] | {title, url}'
        exit 0
      fi
      if [ -z "$(boot_pids)" ]; then
        empty_scans=$((empty_scans + 1))
        if [ "$empty_scans" -ge 3 ]; then
          echo "no process of this boot is running and no renderer target appeared" >&2
          tail -n 40 "$LOG" >&2
          exit 1
        fi
      else
        empty_scans=0
      fi
      sleep 3
    done
    echo "timed out waiting for the renderer page target" >&2
    tail -n 40 "$LOG" >&2
    exit 1
    ;;
  status)
    renderer_targets || echo "CDP endpoint not reachable at $CDP" >&2
    ;;
  stop)
    pids="$(boot_pids | tr '\n' ' ')"
    if [ -z "$pids" ]; then
      echo "nothing to stop"
      exit 0
    fi
    echo "stopping: $pids"
    kill -TERM $pids 2>/dev/null || true
    for _ in $(seq 1 30); do
      [ -z "$(boot_pids)" ] && break
      sleep 1
    done
    left="$(boot_pids | tr '\n' ' ')"
    if [ -n "$left" ]; then
      echo "force killing: $left"
      kill -KILL $left 2>/dev/null || true
      sleep 1
    fi
    echo "stopped; port 9229: $(ss -ltn 2>/dev/null | grep -c ':9229 ') listener(s)"
    ;;
  log)
    tail -n "${2:-60}" "$LOG"
    ;;
  repair)
    # A dev launch wipes packages/desktop/out but leaves tsconfig.app-navigation.tsbuildinfo, so a
    # later `pnpm typecheck` trusts the stale build-info and fails with TS6305. Rebuild that project.
    cd "$REPO_ROOT"
    pnpm exec tsc -b packages/desktop/tsconfig.app-navigation.json --force
    ;;
  *)
    sed -n '2,12p' "$0"
    exit 2
    ;;
esac
