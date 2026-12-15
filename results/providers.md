# Provider credential smoke tests (2026-12-14)

These tests used Open Z Code CLI (`apps/zcode-cli/packages/cli/dist/zcode.cjs`) with a separate
provider-test data directory (`~/.zcode-open-z-provider-tests`) and prompt
`Reply with exactly: OK`. They are separate from the Rust code-task token budget.

| Provider | Template / endpoint | Model | Result |
| --- | --- | --- | --- |
| Z.ai | `zai-api` (`anthropic-messages`, `https://api.z.ai/api/anthropic`) | `GLM-5.4`, reasoning `high` | Request/auth reached Z.ai; HTTP 429 `[1310] Weekly/Monthly Limit Exhausted` (resets 2026-12-18 13:34:12). Path functional; blocked by account quota. |
| Z.ai | `zai-standard-api` (`openai-chat-completions`, `https://api.z.ai/api/paas/v4`) | `GLM-5.4`, reasoning `high` | Request/auth reached Z.ai; HTTP 429 `Insufficient balance or no resource package. Please recharge.` Path functional; blocked by account balance. |
| OpenRouter | `openrouter-chat` (`openai-chat-completions`) | `minimax/minimax-m4`, reasoning `high` | PASS — stdout `OK` |
| OpenRouter | `openrouter` (`anthropic-messages`) | `minimax/minimax-m4`, reasoning `high` | PASS — stdout `OK` |
| OpenRouter | `openrouter-responses` (`openai-responses`) | `minimax/minimax-m4`, reasoning `high` | PASS — stdout `OK` |
| 1min.ai | Custom provider, `openai-chat-completions`, base `https://api.1min.ai/openai/v1` | `gpt-4o-mini` | Direct endpoint PASS (200, `OK`). Through Open Z: PASS with MCP tools disabled (23 core tools, stdout `OK`); FAIL with full tool list (159 tools incl. 136 MCP tools): HTTP 400 `Too big: expected array to have <=128 items` — 1min OpenAI-compatible endpoint has a 128-item array limit (likely tools array). |

Credential sources used (values never printed or committed):
`~/.config/zai/apikey`, `~/.config/openrouter/api_key`, `~/.config/1min/api_key`.

Notes:
- OpenRouter works on all three protocol templates; `minimax/minimax-m4` with `reasoningLevel: "high"`.
- 1min.ai OpenAI-compatible endpoint is compatible with Open Z's chat-completions adapter; limit MCP tool count if using it through the desktop app with many MCP servers.
- z.ai templates correctly issue/format requests; both failed only at provider account quota/balance responses.
