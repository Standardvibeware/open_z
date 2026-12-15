#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/sort_rs"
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

printf 'banana\napple\ncherry\n' | "$BIN" > "$tmp/out"; printf 'apple\nbanana\ncherry\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "default"
printf 'banana\napple\ncherry\n' | "$BIN" -r > "$tmp/out"; printf 'cherry\nbanana\napple\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "reverse"
printf '10\n2\n33\n1\n' | "$BIN" -n > "$tmp/out"; printf '1\n2\n10\n33\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "numeric"
printf '10\n2\n33\n1\n' | "$BIN" -rn > "$tmp/out"; printf '33\n10\n2\n1\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "reverse numeric"
printf 'b\na\nb\nc\na\n' | "$BIN" -u > "$tmp/out"; printf 'a\nb\nc\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "unique"
printf '10\n2\n10\n1\n' | "$BIN" -nu > "$tmp/out"; printf '1\n2\n10\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "numeric unique"
printf 'pear\nfig\napple\n' > "$tmp/input.txt"
"$BIN" "$tmp/input.txt" > "$tmp/out"; printf 'apple\nfig\npear\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "file"
if "$BIN" "$tmp/missing.txt" > "$tmp/out" 2> "$tmp/err"; then fail "missing exit"; fi
[ -s "$tmp/err" ] || fail "missing stderr"

