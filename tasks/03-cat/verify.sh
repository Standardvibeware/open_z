#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/cat_rs"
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

printf 'alpha\n' > "$tmp/a.txt"
printf 'beta\n' > "$tmp/b.txt"
"$BIN" "$tmp/a.txt" "$tmp/b.txt" > "$tmp/out"
printf 'alpha\nbeta\n' > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "files"
printf 'stdin!\n' | "$BIN" > "$tmp/out"
printf 'stdin!\n' > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "stdin"
printf 'middle\n' | "$BIN" "$tmp/a.txt" - "$tmp/b.txt" > "$tmp/out"
printf 'alpha\nmiddle\nbeta\n' > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "dash"
if "$BIN" "$tmp/missing.txt" > "$tmp/out" 2> "$tmp/err"; then fail "missing exit"; fi
[ -s "$tmp/err" ] || fail "missing stderr"

