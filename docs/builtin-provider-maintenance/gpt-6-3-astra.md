# OpenAI GPT-6.3 Astra 配置维护（open_z）

## 来源与范围（2026-12-29）

上游 ZCode **4.2.3** 随包 `config/provider/zcode-builtin.json`（upstream revision **55**）在其原生入口新增 `gpt-6.3-astra`：`openai`、`opencode-zen-responses` 与 `openrouter`，并默认启用。公开 GitHub `zai-org/ZCode` `main` 仍停在 v4.2.0；4.2.3 目前只能从发布包提取配置，源码同步稍后再合。

本次只移植该型号增量，不引入上游同时加入的 xAI 条目（`xai` 模板、`grok-4.7` / `grok-4.6` / `grok-build-0.1` / `grok-4.3` 成员与规则），遵守本分支 no-xAI 规则。

fork 的原生入口均存在，并保留自身 provider 变体：OpenRouter 的三协议同级模板 `openrouter`（Anthropic Messages）、`openrouter-responses`（OpenAI Responses）、`openrouter-chat`（OpenAI Chat Completions）继续共享同一成员表，因此 `openai/gpt-6.3-astra` 同时加入三个同级模板，并按各自协议沿用现有 `gpt-6-astra` 的推理与输出预算映射。其余 13 个云厂商模板与 `ollama-local` 不变。

## 配置合同

| 模板 | 型号 | 默认启用 | 上下文 | 输出上限 | 输入 |
| --- | --- | --- | --- | --- | --- |
| `openai` | `gpt-6.3-astra` | 是 | 1,050,000 | 128,000 | 文本、图片、PDF；不含视频/音频 |
| `opencode-zen-responses` | `gpt-6.3-astra` | 是 | 1,050,000 | 128,000 | 文本、图片、PDF；不含视频/音频 |
| `openrouter` | `openai/gpt-6.3-astra` | 是 | 1,050,000 | 128,000 | 文本、图片、PDF；不含视频/音频 |
| `openrouter-responses` | `openai/gpt-6.3-astra` | 是 | 1,050,000 | 128,000 | 同上，Responses 映射 |
| `openrouter-chat` | `openai/gpt-6.3-astra` | 是 | 1,050,000 | 128,000 | 同上，Chat 映射 |

- 工具调用与 JSON Schema 输出开启；原生搜索与对话中系统消息关闭。
- 推理档位都是 `low / medium / high / xhigh / max`。
- 最终请求映射：
  - `openai-responses`（`openai`、`opencode-zen-responses`、`openrouter-responses`）：`reasoning.effort` + `max_output_tokens`。
  - `anthropic-messages`（`openrouter`）：`output_config.effort` + `max_tokens`。
  - `openai-chat-completions`（`openrouter-chat`）：与原 `openai/gpt-6-astra` 一致，写入 `thinking`、`enable_thinking`、`reasoning_effort`、`reasoning.effort` 与 `max_completion_tokens`。
- 成员顺序沿用上游：`gpt-6.3-astra` 紧跟在 `gpt-6-astra` 之后（OpenRouter 三兄弟放在 `openai/gpt-6-astra` 之后）。
- 正式与测试配置同为 revision **57**（56 → 57），模板总数保持 52；测试 JSON 同步镜像上述成员与模板规则，测试专属 providerSiteRules 不变。

## 验证与待办

- 型号不变量测试：`scripts/test/builtin-provider-gpt63-astra-config.test.mjs`（两环境 Decoder/Resolver、能力、五档映射与最终请求体）。
- 同源与 OpenRouter 变体测试：`apps/zcode-cli/packages/bootstrap/tests/openrouter-builtin-templates.test.ts`（三兄弟共享 72 成员、18 个默认启用、revision 57）。
- 真实 API 未执行（无凭据）；未进行桌面 E2E。后续具备凭据时补 Responses/Messages/Chat 的流式、工具闭环、五档推理与输出预算验证。
- 随产品版本打包交付；本分支禁用远程 CDN 刷新，不上传动态配置。
