# 06-factor

Basic GNU factor. Accept positive integers (>= 2) as command-line arguments, or one or more whitespace-separated positive integers from stdin when no arguments are given. For each integer print `<n>: ` followed by its prime factors in non-decreasing order separated by spaces (with no trailing space), one result per line. `1` prints `1:`. Non-integer or value < 1 writes an error to stderr and exits non-zero.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
