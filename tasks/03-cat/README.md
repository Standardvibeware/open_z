# 03-cat

Basic GNU cat. Concatenate file arguments to stdout in order. A `-` argument reads stdin at that position. With no file arguments read stdin. If a file cannot be read, write an error message to stderr and exit non-zero.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
