#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/echo_rs"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail() { echo "FAIL: $*" >&2; exit 1; }
expect() {
  local label="$1" exp="$2" act="$3"
  if [ "$exp" != "$act" ]; then
    printf 'FAIL %s\nexpected: %q\nactual:   %q\n' "$label" "$exp" "$act" >&2
    exit 1
  fi
}

"$BIN" > "$tmp/out"; printf '\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "empty"
"$BIN" hello world > "$tmp/out"; printf 'hello world\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "simple"
"$BIN" -n alpha beta > "$tmp/out"; printf 'alpha beta' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "-n"
"$BIN" -- -n x > "$tmp/out"; printf -- '-n x\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "--"

