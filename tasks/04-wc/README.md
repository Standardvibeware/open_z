# 04-wc

Basic GNU wc for UTF-8 text. Support flags `-l` (lines), `-w` (words separated by whitespace), and `-c` (bytes), given separately or combined. With no count flags print all three in the order lines, words, bytes, separated by single spaces. Read stdin when no file is given. With a file argument append a space and the file name. Missing files write an error to stderr and exit non-zero.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
