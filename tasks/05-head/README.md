# 05-head

Basic GNU head for UTF-8 text lines. Default prints the first 10 lines. Support `-n N` to print the first N lines, and `-n -N` to print all but the last N lines. Read stdin when no file is given; with one file read that file. Missing files write an error to stderr and exit non-zero. Lines are output with their trailing newlines preserved; if the last input line lacks a newline output it without adding one.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
