# 10-checkers

Basic English draughts command-line engine using the Rust standard library only.

Board coordinates: files a-h (left to right), ranks 1-8 (bottom to top); only dark squares with (fileIndex + rankIndex) even are playable (a1 is dark). Pieces: `r` red man, `b` black man, `R` red king, `B` black king, `.` empty.

Initial board (red starts): red men on ranks 1-3 dark squares, black men on ranks 6-8 dark squares. Red moves toward higher ranks; black moves toward lower ranks. Men move one diagonal step forward to an empty square; kings move one diagonal step in any direction. Any piece may capture an adjacent opponent piece by jumping diagonally over it to an empty square two steps away in the same diagonal direction; captured pieces are removed. Captures are optional and each `move` command performs one step (or one jump). A red man reaching rank 8 becomes `R`; a black man reaching rank 1 becomes `B`.

Read commands from stdin, one per line (ignore blank lines):
- `board` prints the 8 board rows from rank 8 down to rank 1, each 8 characters, one per line.
- `turn` prints `red` or `black`.
- `move <from> <to>` (e.g. `move c3 d4`) validates and applies the move for the current player. On success print `ok` and switch turns. On failure print `error: invalid move` and leave board/turn unchanged.
- `load <rows>` loads a board from 8 slash-separated rows, rank 8 to rank 1 (e.g. `load ......../......../......../......../......../...b..../..r...../........`), without changing whose turn it is.
- `set-turn <red|black>` sets the current player (red or black).
- `quit` exits 0.

Invalid commands print `error: invalid command` and continue.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
