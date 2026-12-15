# Open Z Code Rust port evaluation status

Model: `opencode-go/deepseek-v4.1-flash` via Open Z Code CLI
Budget cap: 1,000,000 tokens
Tokens used: 466,548
Remaining: 533,452

## Tasks

| # | Task | Status | Turns | Tokens | Notes |
| --- | --- | --- | --- | --- | --- |
| 01 | hello | PASS | 3 | 140,317 | first-pass |
| 02 | echo | PASS | 2 | 16,708 | optimized-prompt |
| 03 | cat | PASS | 3 | 30,438 | optimized-prompt |
| 04 | wc | PASS | 2 | 24,149 | optimized-prompt |
| 05 | head | PASS | 2 | 28,005 | optimized-prompt |
| 06 | factor | PASS | 2 | 37,446 | optimized-prompt |
| 07 | sort | PASS | 2 | 34,426 | optimized-prompt |
| 08 | calculator | PASS | 2 | 31,472 | optimized-prompt |
| 09 | tr | PASS | 2 | 34,243 | optimized-prompt |
| 10 | checkers | PASS | 2 | 25,959 | retry-1-fix-borrow |

## Provider credential tests

Pending: z.ai, OpenRouter, and 1min.ai paths are verified separately from the Rust code-task budget.
