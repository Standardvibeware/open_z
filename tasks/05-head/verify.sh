#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/head_rs"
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

seq 1 12 > "$tmp/twelve.txt"
"$BIN" "$tmp/twelve.txt" > "$tmp/out"
seq 1 10 > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "default 10"
"$BIN" -n 3 "$tmp/twelve.txt" > "$tmp/out"
seq 1 3 > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "-n 3"
printf 'a\nb\nc\nd\ne\n' > "$tmp/five.txt"
"$BIN" -n -2 "$tmp/five.txt" > "$tmp/out"
printf 'a\nb\nc\n' > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "-n -2"
printf 'x\ny\nz\n' | "$BIN" -n 2 > "$tmp/out"
printf 'x\ny\n' > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "stdin"
if "$BIN" "$tmp/missing.txt" > "$tmp/out" 2> "$tmp/err"; then fail "missing exit"; fi
[ -s "$tmp/err" ] || fail "missing stderr"

