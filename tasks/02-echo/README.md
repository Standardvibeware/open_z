# 02-echo

Basic GNU echo. Join all arguments with single spaces and print a trailing newline. If the first argument is `-n`, omit the trailing newline. If the first argument is `--`, treat all following arguments literally (do not interpret options). With no arguments print just a newline.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
