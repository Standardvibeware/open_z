# 07-sort

Basic GNU sort for UTF-8 lines. Read lines from stdin, or from one file argument. Default sorts lexicographically by line ascending. Support flags `-r` (reverse), `-n` (compare leading integer values numerically; ties compare the line text lexicographically), and `-u` (remove duplicate adjacent sorted lines by line text). Flags may be separate or combined, e.g. `-rn`. Output sorted lines with newlines. Missing files write an error to stderr and exit non-zero.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
