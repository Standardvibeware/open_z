# 09-tr

Basic GNU tr reading stdin and writing stdout byte-for-byte for the translated characters. Usage: `tr_rs SET1 SET2` translates each character in SET1 to the corresponding character in SET2; if SET2 is shorter, pad with its last character. Support ascending ranges like `a-z` and `0-9` in either set (literal `-` at start/end is literal). Usage `tr_rs -d SET1` deletes characters in SET1. Missing/invalid arguments write an error to stderr and exit non-zero.


Rules:

- Use Rust standard library only; do not add crates.
- Edit only `src/main.rs`.
- Run `bash verify.sh` and make it exit 0.
