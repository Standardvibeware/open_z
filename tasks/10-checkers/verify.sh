#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cargo build --quiet --release --offline
BIN="./target/release/checkers_rs"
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

cat > "$tmp/cmds1" <<'CMDS'
board
turn
move c3 d4
turn
move c3 d4
quit
CMDS
"$BIN" < "$tmp/cmds1" > "$tmp/out"
{
  echo '.b.b.b.b'; echo 'b.b.b.b.'; echo '.b.b.b.b'; echo '........'; echo '........'; echo 'r.r.r.r.'; echo '.r.r.r.r'; echo 'r.r.r.r.'
  echo 'red'; echo 'ok'; echo 'black'; echo 'error: invalid move'
} > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || { diff -u "$tmp/exp" "$tmp/out" >&2 || true; fail "initial/move flow"; }

cat > "$tmp/cmds2" <<'CMDS'
load ......../......../......../......../...b..../..r...../......../........
set-turn red
move c3 e5
board
turn
quit
CMDS
"$BIN" < "$tmp/cmds2" > "$tmp/out"
{
  echo 'ok'; echo '........'; echo '........'; echo '........'; echo '....r...'; echo '........'; echo '........'; echo '........'; echo '........'; echo 'black'
} > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || { diff -u "$tmp/exp" "$tmp/out" >&2 || true; fail "capture"; }

cat > "$tmp/cmds3" <<'CMDS'
load ......../......r./......../......../......../......../......../........
set-turn red
move g7 h8
board
quit
CMDS
"$BIN" < "$tmp/cmds3" > "$tmp/out"
{
  echo 'ok'; echo '.......R'; echo '........'; echo '........'; echo '........'; echo '........'; echo '........'; echo '........'; echo '........'
} > "$tmp/exp"
cmp -s "$tmp/exp" "$tmp/out" || { diff -u "$tmp/exp" "$tmp/out" >&2 || true; fail "promotion"; }

