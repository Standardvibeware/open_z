#!/usr/bin/env bash
# Fixture regression for the feedback filter: bad titles yield zero candidates,
# good titles yield every line.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

run_filter() {
  WATCH_FIXTURE="$1" STATE_FILE="$TMP_DIR/state.json" AUTO_FIX=0 "$HERE/watch.sh" 2>/dev/null \
    | grep -c $'\t' || true
}

bad_count="$(run_filter "$HERE/fixtures/bad-titles.txt")"
good_count="$(run_filter "$HERE/fixtures/good-titles.txt")"
expected_good="$(grep -cve '^$' "$HERE/fixtures/good-titles.txt")"

printf 'bad=%s good=%s expected_good=%s\n' "$bad_count" "$good_count" "$expected_good"
if [[ "$bad_count" -ne 0 || "$good_count" -ne "$expected_good" ]]; then
  echo "filter regression" >&2
  exit 1
fi

# Control characters are stripped without mangling printable text.
ctrl_fixture="$TMP_DIR/ctrl-title.txt"
printf 'MCP tool \007call hangs when the provider stream is interrupted\n' >"$ctrl_fixture"
ctrl_title="$(WATCH_FIXTURE="$ctrl_fixture" STATE_FILE="$TMP_DIR/state.json" AUTO_FIX=0 "$HERE/watch.sh" 2>/dev/null | cut -f2)"
if [[ "$ctrl_title" != "MCP tool call hangs when the provider stream is interrupted" ]]; then
  printf 'control-char stripping regression: %q\n' "$ctrl_title" >&2
  exit 1
fi
