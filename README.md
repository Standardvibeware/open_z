<p align="center">
  <img src="docs/assets/readme-banner.svg" alt="open_z: ZCode fork for desktop and terminal" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/zai-org/ZCode"><img src="https://img.shields.io/badge/based_on-ZCode%204.2.0-0ea5e9?style=flat-square" alt="Based on ZCode 4.2.0" /></a>
  <img src="https://img.shields.io/badge/node-24.14.0-3c873a?style=flat-square" alt="Node 24.14.0" />
  <img src="https://img.shields.io/badge/pnpm-10.33.2-f69220?style=flat-square" alt="pnpm 10.33.2" />
  <a href="#provider-catalog"><img src="https://img.shields.io/badge/providers-52%20templates-0f172a?style=flat-square" alt="52 provider templates" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-111827?style=flat-square" alt="Apache-2.0 license" /></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> · <a href="#provider-catalog">Providers</a> · <a href="#repository-map">Repository map</a> · <a href="#build-and-verify">Build and verify</a> · <a href="FORK.md">Fork notes</a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
</p>

open_z is a private fork of [ZCode](https://github.com/zai-org/ZCode), synced to v4.2.0. It keeps two surfaces: the Electron desktop workspace and the terminal Agent CLI/TUI. The browser client, HTTP/WebSocket server, web-share package, remote-control entry points, and upstream telemetry reporting are removed. The agent runtime, provider layer, plugins, and tools remain.

## What changed

| Area | open_z |
| --- | --- |
| Surfaces | `packages/desktop` for Electron main, host, renderer, and packaging. `apps/zcode-cli` for the Agent CLI, TUI, runtime, and tools. |
| Telemetry | Exporters and telemetry-only modules are deleted instead of hidden behind a flag. Retained compatibility shells are listed in [FORK.md](FORK.md) and send no data. |
| Providers | The bundled catalog is authoritative and remote CDN refresh is disabled. Revision 56 ships 52 templates, including OpenRouter in three protocols, 13 common cloud providers, and local Ollama. |
| Upstream | ZCode v4.2.0 (CLI 0.18.4), last synced 2026-12-07. Fork decisions and the sync procedure live in [FORK.md](FORK.md). |
| Toolchain | Node.js 24.14.0 and pnpm 10.33.2, pinned in [mise.toml](mise.toml). Desktop packaging targets macOS, Windows, and Linux. |

## Quick start

Install Git, Node.js 24.14.0, and pnpm 10.33.2. Run commands from the repository root.

```bash
git clone https://github.com/Standardvibeware/open_z.git
cd open_z
pnpm bootstrap
```

`pnpm bootstrap` installs workspace dependencies, prepares local desktop runtime assets, and builds the workspace. Remote asset preparation stays separate; run `pnpm bootstrap:with-remote` when working with remote workspaces.

### Desktop app

```bash
pnpm dev:desktop
pnpm dev:desktop:test
```

`pnpm dev:desktop` uses production service configuration, prepares local runtime assets, builds the desktop Agent, and starts Electron with source watchers. Use `dev:desktop:test` for the test environment. Set `ZCODE_DATA_BASE_DIR` to keep development data in a separate directory.

### CLI

```bash
node scripts/build-desktop-agent-cli.mjs
pnpm --filter @zcode/cli build
node apps/zcode-cli/packages/cli/dist/zcode.cjs --help
```

The CLI source lives in [apps/zcode-cli](apps/zcode-cli/) as a normal directory in this repository. No submodule checkout is needed. For model configuration, non-interactive runs, tools, extensions, and trajectory capture, see the [CLI usage guide](apps/zcode-cli/docs/usage/README.md).

## Provider catalog

The bundled config in [config/provider/zcode-builtin.json](config/provider/zcode-builtin.json) is revision 56. Model metadata, context limits, input formats, and tool support come from the bundled models.dev snapshot.

| Group | Templates | Notes |
| --- | --- | --- |
| OpenRouter | `openrouter`, `openrouter-responses`, `openrouter-chat` | Shared 71-model list across Messages, Responses, and Chat Completions. Live catalog sync and default-provider preference are enabled. |
| Common cloud APIs | `groq`, `mistral`, `togetherai`, `fireworks-ai`, `cerebras`, `perplexity`, `cohere`, `deepinfra`, `huggingface`, `ollama-cloud`, `nvidia`, `novita-ai`, `vercel` | API-key authentication over OpenAI-compatible endpoints, with curated model lists and explicit template rules. |
| Local models | `ollama-local` | Targets `http://127.0.0.1:11434/v1`. Add your pulled model tags in provider settings; enter `ollama` as the placeholder API key because the schema requires a nonblank key. |
| Upstream providers | Z.ai/BigModel, Moonshot/Kimi, MiniMax, DeepSeek, Qwen/Alibaba, Xiaomi, Tencent TokenHub, Volcengine, StepFun, SiliconFlow, OpenAI, Anthropic, Google, OpenCode Go/Zen | Retained from upstream v4.2.0 with excluded-vendor entries stripped. |

Perplexity members are marked without tool calling. Reasoning options use conservative single-state mappings and send no extra provider parameters; native JSON Schema output stays disabled unless verified for that provider. Azure OpenAI, Amazon Bedrock, Google Vertex, and other local servers such as LM Studio remain custom-provider configurations because they need deployment names, cloud credentials, or user-managed model lists. See [FORK.md](FORK.md) and [config/README.md](config/README.md) for details.

## How the pieces connect

```mermaid
flowchart LR
  desktop["Desktop app"] --> host["Window-scoped Local Host"]
  host --> runtime["Agent runtime"]
  cli["Terminal CLI / TUI"] --> runtime
  runtime --> providers["Provider layer"]
  bundled[("Bundled provider config<br/>revision 56")] --> providers
  providers --> endpoints["Model APIs<br/>local Ollama"]
```

## Repository map

| Path | Responsibility |
| --- | --- |
| `packages/desktop` | Electron main, host, renderer, and desktop packaging |
| `packages/ui` | Shared React components, hooks, and Zustand state |
| `packages/services` | Business services and persistence |
| `packages/shared`, `packages/rpc`, `packages/client` | Shared protocols and types, RPC framework, Agent client SDK |
| `packages/provider`, `packages/provider-node` | Provider configuration, resolution, and Node implementations |
| `apps/zcode-cli` | Agent CLI, TUI, runtime, and tools |
| `scripts`, `config`, `third-party` | Build scripts, bundled provider config, and third-party notice material |

## Configuration

The root [.env.example](.env.example) lists service URLs and build settings; copy it to `.env` and keep local overrides in `.env.local`. Choose the desktop environment with `dev:desktop:test` or `dev:desktop:prod`.

| Setting | Purpose |
| --- | --- |
| `ZCODE_DATA_BASE_DIR` | Application data base directory; data lives under its `.zcode/` child |
| `ZCODE_BUILTIN_PROVIDER_CONFIG_FILE` | Path to a local provider config; falls back to the bundled config when unset |
| `ZCODE_DIST_BASE_URL` | Download root used by the CLI distribution installer |

See [config/README.md](config/README.md) for the default provider configuration shipped with the client.

## Packaging

### Desktop

```bash
pnpm bundle:desktop
pnpm bundle:desktop -- --os win --arch x64
pnpm bundle:desktop -- --help
```

The default target is macOS arm64 and the default output directory is `packages/desktop/dist/`. `--os` accepts `mac`, `win`, or `linux`; `--arch` accepts `x64` or `arm64`. Building installers and signing them require the tools and configuration for the target platform.

### ZCode CLI

This fork ships the terminal Agent CLI/TUI only; Web mode was removed. Build and inspect the help output:

```bash
node scripts/build-desktop-agent-cli.mjs
pnpm --filter @zcode/cli build
node apps/zcode-cli/packages/cli/dist/zcode.cjs --help
```

`pnpm release:cli:dry` only prints the next version; it does not produce a tarball. Running the CLI requires Node.js, using the version in `mise.toml`. The upstream aggregate distribution packaging script is not part of this fork. See [third-party/README.md](third-party/README.md) for notice generation and distribution checks.

## Build and verify

```bash
pnpm typecheck
pnpm lint
pnpm verify:desktop
pnpm verify:pre-push
```

`pnpm verify:desktop` builds the production desktop app and runs an isolated boot/renderer check. `pnpm verify:pre-push` runs typecheck, lint, stale-doc and database schema checks, architecture checks, the desktop build and boot check, and affected engineering tests. CLI package tests run through their package Vitest entries; bootstrap provider template tests live in [apps/zcode-cli/packages/bootstrap/tests/openrouter-builtin-templates.test.ts](apps/zcode-cli/packages/bootstrap/tests/openrouter-builtin-templates.test.ts).

## Docs

| Document | What it covers |
| --- | --- |
| [FORK.md](FORK.md) | Fork charter, culled surfaces, provider policy, telemetry decisions, upstream sync procedure |
| [CHANGELOG.md](CHANGELOG.md) | Fork changes and upstream sync milestones |
| [DEV_NOTES.md](DEV_NOTES.md) | Current state, verification commands, environment gotchas |
| [CLI usage guide](apps/zcode-cli/docs/usage/README.md) | Model config, non-interactive runs, tools, extensions, evaluation, trajectories |
| [config/README.md](config/README.md) | Bundled provider configuration |
| [UI_PLUGIN.md](UI_PLUGIN.md) / [UI_PLUGIN.en.md](UI_PLUGIN.en.md) | UI plugin API and development workflow |
| [NOTICE.md](NOTICE.md) | Feature scope, execution and data risks, licensing, third-party notices |

<details>
<summary>Upstream sync history</summary>

- 2026-12-07: ZCode v4.2.0
- 2026-12-07: ZCode v4.1.2
- 2026-11-23: ZCode v4.0.0
- 2026-11-12: ZCode v3.18.2
- 2026-11-12: ZCode v3.18.1
- 2026-11-11: ZCode v3.18.0
- 2026-11-03: ZCode v3.17.2
- 2026-10-30: ZCode v3.17.1
- 2026-10-29: ZCode v3.17.0
- 2026-10-19: ZCode v3.16.2
- 2026-10-16: ZCode v3.16.1
- 2026-10-16: ZCode v3.15.4
- 2026-10-10: ZCode v3.15.1
- 2026-09-23: ZCode v3.14.3

</details>

<p align="center">
  Based on <a href="https://github.com/zai-org/ZCode">ZCode</a> v4.2.0 · <a href="LICENSE">Apache-2.0</a> · <a href="FORK.md">Fork notes</a>
</p>
