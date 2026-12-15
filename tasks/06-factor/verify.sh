#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/factor_rs"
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

"$BIN" 12 17 100 > "$tmp/out"
printf '12: 2 2 3\n17: 17\n100: 2 2 5 5\n' > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "args"
printf '7\n9 10\n' | "$BIN" > "$tmp/out"
printf '7: 7\n9: 3 3\n10: 2 5\n' > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || fail "stdin"
"$BIN" 1 > "$tmp/out"; printf '1:\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "one"
if "$BIN" 0 > "$tmp/out" 2> "$tmp/err"; then fail "zero exit"; fi
if "$BIN" abc > "$tmp/out" 2> "$tmp/err"; then fail "alpha exit"; fi

