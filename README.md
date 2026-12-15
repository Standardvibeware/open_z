# Open Z Code Rust port evaluation

Ten incremental Rust-only ports of small GNU-style CLI programs.

Each task lives in `tasks/<id>/` with a `README.md` specification, a `Cargo.toml`,
a placeholder `src/main.rs`, and an executable `verify.sh` test script.
The evaluation harness asks Open Z Code to implement `src/main.rs` only.

Results and token usage are recorded in `results/usage.json` and `results/status.md`.
