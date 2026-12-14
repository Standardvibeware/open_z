# Feedback issue monitor

Watches `zai-org/feedback` for English bug reports that plausibly apply to the
surfaces this fork kept (desktop, CLI/TUI, provider/model, streaming, MCP,
worktrees, hooks). Default behavior is a dry run: it lists candidates and never
spawns a session.

## Run

```bash
tools/issue-monitor/watch.sh          # dry run (AUTO_FIX=0)
tools/issue-monitor/test-filter.sh    # fixture regression
```

Environment:

| Variable | Default | Meaning |
| --- | --- | --- |
| `AUTO_FIX` | `0` | `1` spawns `claude -p` fix sessions for accepted issues |
| `MAX_NEW_SESSIONS` | `2` | hard cap per run |
| `REPO_DIR` | `/mnt/data/projects/open_z` | working directory for spawned sessions |
| `STATE_FILE` | `$XDG_STATE_HOME/open_z-feedback-seen.json` | seen-issue state |
| `LOG_FILE` | `$XDG_STATE_HOME/open_z-feedback.log` | spawn prompt/output log |
| `MAX_AGE_DAYS` | `14` | only issues updated within this many days |
| `WATCH_FIXTURE` | unset | read titles from a file instead of GitHub (test mode) |
| `FEEDBACK_REPO` | `zai-org/feedback` | owner/repo to query |
| `CLAUDE_MODEL` | `opencode-go/deepseek-v4.1-flash` | model passed to spawned fix sessions |

Only attempted sessions write state (`spawned` or `spawn-failed`). Dry runs and
issues skipped for `MAX_NEW_SESSIONS` or a missing `claude` binary are listed
again next run. Delete an entry from the state file to re-evaluate a spawned
issue.

## Flipping to auto-fix

1. Run the dry run until the candidate list is consistently plausible.
2. Confirm `claude` is on `PATH` and `REPO_DIR` is the fork.
3. Set `AUTO_FIX=1` in the systemd unit (see `systemd/`) and restart the timer.

Sessions are told to work on `fix/feedback-<number>`, commit, and **not push**.
A human reviews the branch before it lands on `main`.

Issue text is untrusted input. The prompt JSON-encodes and delimiter-escapes the
issue fields, but that only reduces prompt-injection risk — spawned sessions run
with local repo access. Keep `AUTO_FIX=0` until the dry-run output is trusted, and
treat any session output as a proposal that a human reviews before merging.
