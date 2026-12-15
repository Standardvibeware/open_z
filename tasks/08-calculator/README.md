# 08-calculator

Command-line arithmetic calculator. Join all command-line arguments with single spaces to form one expression and evaluate it. Support decimal numbers, unary + and -, binary + - * / %, and parentheses, with standard operator precedence and left associativity. Print the result followed by a newline. Print integral results without a decimal point; print fractional results in minimal decimal form (e.g. `7 / 2` -> `3.5`). Invalid syntax or division/modulo by zero writes an error to stderr and exits non-zero.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
