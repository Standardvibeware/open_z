#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/calc_rs"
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

"$BIN" '2 + 3 * (4 - 1)' > "$tmp/out"; printf '11\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "precedence"
"$BIN" '-(2.5 + 1.5) * 2' > "$tmp/out"; printf -- '-8\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "decimal unary"
"$BIN" '7 / 2' > "$tmp/out"; printf '3.5\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "division"
"$BIN" '10 % 3' > "$tmp/out"; printf '1\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "modulo"
if "$BIN" '2 +' > "$tmp/out" 2> "$tmp/err"; then fail "syntax exit"; fi
[ -s "$tmp/err" ] || fail "syntax stderr"
if "$BIN" '1 / 0' > "$tmp/out" 2> "$tmp/err"; then fail "divide zero exit"; fi
[ -s "$tmp/err" ] || fail "divide zero stderr"

