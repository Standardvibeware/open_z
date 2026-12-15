#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/tr_rs"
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

printf 'hello' | "$BIN" a-z A-Z > "$tmp/out"; printf 'HELLO' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "range upper"
printf 'abc123' | "$BIN" abc xyz > "$tmp/out"; printf 'xyz123' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "abc xyz"
printf 'abc' | "$BIN" abc x > "$tmp/out"; printf 'xxx' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "pad last"
printf 'hello world' | "$BIN" -d aeiou > "$tmp/out"; printf 'hll wrld' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "delete"
printf 'a1b2' | "$BIN" 0-9 '#' > "$tmp/out"; printf 'a#b#' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "digit range"
if "$BIN" > "$tmp/out" 2> "$tmp/err"; then fail "no args exit"; fi
if "$BIN" -d > "$tmp/out" 2> "$tmp/err"; then fail "delete no set exit"; fi

