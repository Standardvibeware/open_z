#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/wc_rs"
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

printf 'one two\nthree\nfour five six\n' > "$tmp/sample.txt"
cat "$tmp/sample.txt" | "$BIN" > "$tmp/out"; printf '3 6 28\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "stdin default"
cat "$tmp/sample.txt" | "$BIN" -l > "$tmp/out"; printf '3\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "-l"
cat "$tmp/sample.txt" | "$BIN" -w > "$tmp/out"; printf '6\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "-w"
cat "$tmp/sample.txt" | "$BIN" -c > "$tmp/out"; printf '28\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "-c"
"$BIN" -l "$tmp/sample.txt" > "$tmp/out"; printf '3 %s\n' "$tmp/sample.txt" > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "file"
cat "$tmp/sample.txt" | "$BIN" -l -c > "$tmp/out"; printf '3 28\n' > "$tmp/exp"; cmp -s "$tmp/exp" "$tmp/out" || fail "combined"
if "$BIN" "$tmp/missing.txt" > "$tmp/out" 2> "$tmp/err"; then fail "missing exit"; fi
[ -s "$tmp/err" ] || fail "missing stderr"

