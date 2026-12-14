<p align="center">
  <img src="docs/assets/readme-banner.svg" alt="open_z：面向桌面和终端的 ZCode 分支" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/zai-org/ZCode"><img src="https://img.shields.io/badge/based_on-ZCode%204.2.0-0ea5e9?style=flat-square" alt="基于 ZCode 4.2.0" /></a>
  <img src="https://img.shields.io/badge/node-24.14.0-3c873a?style=flat-square" alt="Node 24.14.0" />
  <img src="https://img.shields.io/badge/pnpm-10.33.2-f69220?style=flat-square" alt="pnpm 10.33.2" />
  <a href="#provider-catalog"><img src="https://img.shields.io/badge/providers-52%20templates-0f172a?style=flat-square" alt="52 个 Provider 模板" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-111827?style=flat-square" alt="Apache-2.0 许可证" /></a>
</p>

<p align="center">
  <a href="#quick-start">快速开始</a> · <a href="#provider-catalog">Provider 目录</a> · <a href="#repository-map">仓库结构</a> · <a href="#build-and-verify">构建与验证</a> · <a href="FORK.md">分支说明</a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

open_z 是 [ZCode](https://github.com/zai-org/ZCode) 的私有分支，当前同步到 v4.2.0。本分支只保留两个使用入口：Electron 桌面工作台，以及终端 Agent CLI/TUI。浏览器客户端、HTTP/WebSocket 服务端、web-share 包、远程控制入口和上游遥测上报均已移除；Agent 运行时、Provider 层、插件和工具保留。

## 本分支的变化

| 范围 | open_z |
| --- | --- |
| 使用入口 | `packages/desktop` 提供 Electron Main、Host、Renderer 与桌面打包；`apps/zcode-cli` 提供 Agent CLI、TUI、运行时与工具。 |
| 遥测 | 上报模块和仅用于遥测的 UI 模块直接删除，不再靠开关隐藏。保留的兼容壳记录在 [FORK.md](FORK.md)，不发送数据。 |
| Provider | 内置配置是唯一来源，远程 CDN 刷新已禁用。revision 56 共 52 个模板，包含 OpenRouter 三种协议入口、13 个常见云厂商和本地 Ollama。 |
| 上游基线 | ZCode v4.2.0（CLI 0.18.4），最近同步日期 2026-12-07。分支决策和同步流程见 [FORK.md](FORK.md)。 |
| 工具链 | Node.js 24.14.0 和 pnpm 10.33.2，版本固定在 [mise.toml](mise.toml)。桌面打包面向 macOS、Windows 和 Linux。 |

<a id="quick-start"></a>

## 快速开始

准备 Git、Node.js 24.14.0 和 pnpm 10.33.2。以下命令均在仓库根目录执行。

```bash
git clone https://github.com/Standardvibeware/open_z.git
cd open_z
pnpm bootstrap
```

`pnpm bootstrap` 安装 workspace 依赖、准备本地桌面运行资源，并构建 workspace。远程资源准备保持独立，需要处理远程工作区时再运行 `pnpm bootstrap:with-remote`。

常用初始化命令：

| 命令 | 用途 |
| --- | --- |
| `pnpm install` | 只安装依赖 |
| `pnpm prepare:desktop-runtime` | 准备桌面运行资源，默认包含远程资源 |
| `pnpm bootstrap:with-remote` | 安装依赖并准备本地与远程资源，跳过桌面 bundle |
| `pnpm build` | 递归执行各 workspace 包的构建脚本 |

### 桌面版

```bash
pnpm dev:desktop
pnpm dev:desktop:test
```

`pnpm dev:desktop` 使用生产服务配置，启动前会准备本地运行资源、构建桌面 Agent，再启动 Electron 和源码监听。需要测试环境时使用 `dev:desktop:test`；设置 `ZCODE_DATA_BASE_DIR` 可把开发数据放到单独目录。

### CLI

```bash
node scripts/build-desktop-agent-cli.mjs
pnpm --filter @zcode/cli build
node apps/zcode-cli/packages/cli/dist/zcode.cjs --help
```

CLI 源码位于 [apps/zcode-cli](apps/zcode-cli/)，随仓库一起克隆，无需初始化 Git submodule。模型配置、非交互调用、工具与扩展、批量评测和轨迹记录见 [CLI 使用指南](apps/zcode-cli/docs/usage/README.md)。

<a id="provider-catalog"></a>

## Provider 目录

内置配置 [config/provider/zcode-builtin.json](config/provider/zcode-builtin.json) 当前为 revision 56。模型元数据、上下文上限、输入格式和工具能力来自随包附带的 models.dev 快照。

| 分组 | 模板 | 说明 |
| --- | --- | --- |
| OpenRouter | `openrouter`、`openrouter-responses`、`openrouter-chat` | 三种协议共用同一份 71 个模型列表；启用在线模型目录同步和默认 Provider 优先选择。 |
| 常见云 API | `groq`、`mistral`、`togetherai`、`fireworks-ai`、`cerebras`、`perplexity`、`cohere`、`deepinfra`、`huggingface`、`ollama-cloud`、`nvidia`、`novita-ai`、`vercel` | API-key 鉴权的 OpenAI 兼容端点，带筛选后的模型列表和显式模板规则。 |
| 本地模型 | `ollama-local` | 默认地址 `http://127.0.0.1:11434/v1`。在 Provider 设置中添加本机已拉取的模型标签；配置 schema 要求 API key 非空，创建时填写占位值 `ollama`。 |
| 上游 Provider | Z.ai/BigModel、Moonshot/Kimi、MiniMax、DeepSeek、Qwen/Alibaba、Xiaomi、Tencent TokenHub、Volcengine、StepFun、SiliconFlow、OpenAI、Anthropic、Google、OpenCode Go/Zen | 从上游 v4.2.0 保留，并清理排除厂商的模板、成员和规则。 |

Perplexity 成员标记为不支持工具调用。推理选项采用保守的单状态映射，不额外发送厂商参数；原生 JSON Schema 输出默认关闭，除非已针对该厂商验证。Azure OpenAI、Amazon Bedrock、Google Vertex 以及 LM Studio 等其他本地服务继续通过自定义 Provider 配置，因为它们需要部署名、云凭证或用户自行维护模型列表。更多细节见 [FORK.md](FORK.md) 和 [config/README.md](config/README.md)。

## 组件连接方式

```mermaid
flowchart LR
  desktop["桌面应用"] --> host["窗口级 Local Host"]
  host --> runtime["Agent 运行时"]
  cli["终端 CLI / TUI"] --> runtime
  runtime --> providers["Provider 层"]
  bundled[("内置 Provider 配置<br/>revision 56")] --> providers
  providers --> endpoints["模型 API<br/>本地 Ollama"]
```

<a id="repository-map"></a>

## 仓库结构

| 路径 | 职责 |
| --- | --- |
| `packages/desktop` | Electron Main、Host、Renderer 与桌面打包 |
| `packages/ui` | 共享 React 组件、hooks 与 Zustand 状态 |
| `packages/services` | 业务服务与持久化 |
| `packages/shared`、`packages/rpc`、`packages/client` | 共享协议和类型、RPC 框架、Agent 客户端 SDK |
| `packages/provider`、`packages/provider-node` | Provider 配置、解析与 Node 实现 |
| `apps/zcode-cli` | Agent CLI、TUI、运行时与工具 |
| `scripts`、`config`、`third-party` | 构建脚本、内置 Provider 配置与第三方声明材料 |

## 配置

根目录 [.env.example](.env.example) 提供服务地址和构建配置示例；本地覆盖可写入 `.env.local`。开发环境通过 `dev:desktop:test` / `dev:desktop:prod` 选择。

| 配置 | 用途 |
| --- | --- |
| `ZCODE_DATA_BASE_DIR` | 应用数据基目录，数据写入其下的 `.zcode/` |
| `ZCODE_BUILTIN_PROVIDER_CONFIG_FILE` | 本地 Provider 配置文件路径；未设置时使用内置配置 |
| `ZCODE_DIST_BASE_URL` | 命令行安装脚本使用的下载根地址 |

随客户端发布的默认 Provider 配置见 [config/README.md](config/README.md)。

## 打包

### 桌面版

```bash
pnpm bundle:desktop
pnpm bundle:desktop -- --os win --arch x64
pnpm bundle:desktop -- --help
```

默认目标为 macOS arm64，默认输出目录为 `packages/desktop/dist/`。`--os` 支持 `mac`、`win`、`linux`，`--arch` 支持 `x64`、`arm64`；实际打包和签名需要目标平台的工具与配置。

### ZCode 命令行版

本分支只提供终端 Agent CLI/TUI，Web 模式已随 cull 移除。构建并查看帮助：

```bash
node scripts/build-desktop-agent-cli.mjs
pnpm --filter @zcode/cli build
node apps/zcode-cli/packages/cli/dist/zcode.cjs --help
```

`pnpm release:cli:dry` 只查询下一个版本号，不会生成 tarball。运行 CLI 需要 Node.js，版本以 `mise.toml` 为准；上游聚合发行打包脚本未包含在本分支中。第三方声明生成和发行校验见 [third-party/README.md](third-party/README.md)。

<a id="build-and-verify"></a>

## 构建与验证

```bash
pnpm typecheck
pnpm lint
pnpm verify:desktop
pnpm verify:pre-push
```

`pnpm verify:desktop` 构建生产桌面应用并执行隔离启动与渲染检查。`pnpm verify:pre-push` 运行 typecheck、lint、过期文档和数据库 schema 检查、架构检查、桌面构建与启动检查，以及受影响的工程测试。CLI 包测试使用各包自己的 Vitest 入口；bootstrap Provider 模板测试位于 [apps/zcode-cli/packages/bootstrap/tests/openrouter-builtin-templates.test.ts](apps/zcode-cli/packages/bootstrap/tests/openrouter-builtin-templates.test.ts)。

## 文档

| 文档 | 内容 |
| --- | --- |
| [FORK.md](FORK.md) | 分支章程、移除范围、Provider 策略、遥测决策与上游同步流程 |
| [CHANGELOG.md](CHANGELOG.md) | 分支变更与上游同步记录 |
| [DEV_NOTES.md](DEV_NOTES.md) | 当前状态、验证命令与环境注意事项 |
| [CLI 使用指南](apps/zcode-cli/docs/usage/README.md) | 模型配置、非交互调用、工具、扩展、评测与轨迹 |
| [config/README.md](config/README.md) | 内置 Provider 配置说明 |
| [UI_PLUGIN.md](UI_PLUGIN.md) / [UI_PLUGIN.en.md](UI_PLUGIN.en.md) | UI Plugin API 与开发流程 |
| [NOTICE.md](NOTICE.md) | 功能范围、执行与数据风险、许可与第三方声明 |

<details>
<summary>上游同步记录</summary>

- 2026-12-07：ZCode v4.2.0
- 2026-12-07：ZCode v4.1.2
- 2026-11-23：ZCode v4.0.0
- 2026-11-12：ZCode v3.18.2
- 2026-11-12：ZCode v3.18.1
- 2026-11-11：ZCode v3.18.0
- 2026-11-03：ZCode v3.17.2
- 2026-10-30：ZCode v3.17.1
- 2026-10-29：ZCode v3.17.0
- 2026-10-19：ZCode v3.16.2
- 2026-10-16：ZCode v3.16.1
- 2026-10-16：ZCode v3.15.4
- 2026-10-10：ZCode v3.15.1
- 2026-09-23：ZCode v3.14.3

</details>

<p align="center">
  基于 <a href="https://github.com/zai-org/ZCode">ZCode</a> v4.2.0 · <a href="LICENSE">Apache-2.0</a> · <a href="FORK.md">分支说明</a>
</p>
