<p align="center">
  <img src="assets/brand/repository-banner.svg" alt="Free Online AI Platform" width="100%">
</p>

<h1 align="center">Free Online AI Platform</h1>

<p align="center"><strong>One workspace that connects every free AI model source, routes work to the best eligible model, and runs agents on your projects.</strong></p>

<p align="center">
  <a href="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml"><img src="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22+">
  <img src="https://img.shields.io/badge/Release-Pre--release-orange" alt="Pre-release">
</p>

> **Pre-release.** No stable version, npm package or signed installer is published yet. The list under [Status](#status) says exactly what works and what does not.

## What it is

A self-hosted AI control plane and desktop app. You add your own provider keys (or use keyless access platforms and local models), the platform enforces a **free-first** policy, tracks quota, and routes requests to eligible models. Agents work on projects inside isolated workspaces.

Goals, stated honestly:

- **Free first.** Only model offers with verified free status are routed by default. Unknown, trial and paid offers are blocked from the free route, and a free route never silently falls back to paid.
- **Paid is optional and separate.** Paid models live in their own section with their own opt-in, budget and accounting.
- **Maximum free capacity.** The platform aims to combine every legitimate free quota (provider keys, access platforms, local models) to give users as many tokens as possible per month. Tens of trillions of tokens per month is a *target*, not a guarantee: real capacity is whatever providers grant and what local hardware can serve, and the platform reports measured usage only. It does not create accounts, rotate identities or chain gateways to evade quotas or terms.

## Integrations

The directory below is an inventory of **180 services** in 7 access types. Every entry is currently **directory-only** unless marked ◆ (a ready-made connection preset exists; 19 do); no entry has verified free-tier evidence yet, so none is routed as free until it is verified. Access type is the platform's classification and is not yet verified against each vendor. † = identity/product still needs research.

### Providers that issue you an API key (92)

You create an account with the company and paste the key into the platform. Includes direct model companies, inference hosts, cloud AI platforms, key-based aggregators and media APIs.

AI/ML API, AI21 Labs, Aleph Alpha, Alibaba Cloud, Amazon Bedrock, Anthropic, AssemblyAI, Atlas Cloud, Baidu AI, Baseten, Black Forest Labs, ByteDance, Cartesia, Cerebras ◆, Chutes, Cloudflare AI Gateway, Cloudflare Workers AI ◆, Cohere, CometAPI, Databricks, Deepgram, DeepInfra, DeepSeek ◆, DevPass †, DigitalOcean Gradient AI, Eden AI, ElevenLabs, fal.ai, Featherless AI, Fireworks AI ◆, FriendliAI, Google AI ◆, Google Vertex AI, Groq ◆, Helicone, Huawei Cloud ModelArts, Hugging Face Inference Providers, Hyperbolic, IBM watsonx, Ideogram, Inception Labs, Kling AI, Leonardo AI, Lepton AI, Liquid AI, Luma AI, Microsoft Azure AI Foundry, MiniMax, Mistral AI ◆, Modal, Moonshot AI, Murf AI, Naver AI, Nebius AI, Nexos.ai, Novita AI, NVIDIA NIM ◆, OpenAI ◆, OpenAI-compatible API, OpenRouter ◆, Oracle OCI Generative AI, OVHcloud AI, Parasail, Pika, PlayHT, Portkey, Recraft, Reka AI, Replicate, Requesty, RunPod, Runway, SambaNova, Sarvam AI, Scaleway AI, SiliconFlow, Snowflake Cortex, Speechmatics, Stability AI, Suno, Tencent AI, Together AI, Udio, Unify, Upstage, Vercel AI Gateway, WaveSpeedAI, Writer, xAI ◆, Xiaomi, Yandex Cloud AI Studio, Z.ai

### Access platforms (model access without your own key) (1)

Platforms that expose models themselves, possibly before you add any key. Kept separate from key providers because their limits, terms and availability are set by the platform, not by a key you own.

OpenCode Zen

### Gateway software you run (42)

Self-hosted gateways/routers. You supply the upstream keys; the platform can sit in front of or behind them.

9Router, agentgateway, AI Proxy, AI Suite, AISIX, APIPark, AxonHub, Bifrost ◆, Claude Code Router, CLIProxyAPI, CPA-Manager-Plus, FreeLLMAPI ◆, GoModel, GPT-Load, Kaeso †, LiteLLM Cloud ◆, LLM Gateway, LLM-API-Key-Proxy, LLMIO, Manifest, MCPJungle, metapi, NadirClaw, New API, OmniRoute ◆, One API, opencodex, OpenGateLLM, OpenProxyAI, OptiLLM, Otari, Plano, Portkey Gateway, RelayPlane, Respan Gateway, Semantic Router, Shepherd Model Gateway, TensorZero, ThinkWatch, TokenHub, Traceloop Hub, YoloRouter

### Local model servers (11)

Models running on your own machine.

Jan, KoboldCpp, llama.cpp, LM Studio ◆, LocalAI, MLC LLM, Ollama ◆, Petals, SGLang ◆, Text Generation Inference, vLLM ◆

### Coding clients (17)

Tools that consume a gateway endpoint. They are not model sources.

Claude Code, Cline, Codex CLI, Crush, Cursor, DeepSeek Harness †, Goose, Hermes, Kilo, MiMo Code †, OpenClaw, OpenCode, Pi, Qwen Code, Reasonix †, Roo Code, ZCode †

### API-management and MCP gateways (6)

General gateway infrastructure; not model sources.

Apache APISIX, Higress, kgateway, Kong AI Gateway, MCP Context Forge, Tyk

### Unclassified (11)

Named in a source list but not yet classified.

Agnes AI †, AI Horde, AINative Studio †, Aion Labs, BazaarLink †, GitHub Models, LLM7, NaraRouter †, NavyAI †, Pollinations, Routeway †

Browse and filter the same data from a running instance: `GET /api/v1/catalog/providers?accessModel=PLATFORM_ACCESS&category=API_AGGREGATOR&q=zen`.

## Install

Requirements: Node.js 22+, Git. The Docker path also needs Docker Compose v2 and OpenSSL (Linux/macOS) or PowerShell 7 + WSL 2 (Windows).

### From the repository (terminal)

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
./scripts/free-ai start          # first run sets up everything; Windows: ./scripts/free-ai.ps1 start
./scripts/free-ai url            # prints the web console address
```

The setup script generates the bootstrap token and encryption key in a private `.env`. Back up that `.env` (the encryption key) together with PostgreSQL before upgrading.

### npm (not published yet)

Package `free-online-ai-platform`, command `free-ai`. Once published: `npm install --global free-online-ai-platform`, then `free-ai doctor` and `free-ai install`. Do not run these before the package appears on npm.

CLI commands: `install`, `start`, `stop`, `restart`, `status`, `doctor`, `logs`, `backup`, `config`, `url`, `api-url`, `version`, `update`, `uninstall`, `help`.

### Desktop app

The Electron shell lives in `apps/desktop` (Windows NSIS, macOS DMG/ZIP, Linux AppImage/DEB/RPM): `cd apps/desktop && npm install && npm run dist:win` (or `dist:mac`, `dist:linux`) on the matching OS. It installs and starts the platform through the CLI. Builds are unsigned.

### From source (development)

```bash
pnpm install --frozen-lockfile
pnpm prisma:generate && pnpm prisma:migrate:deploy   # needs DATABASE_URL
pnpm api:build && pnpm web:build
pnpm typecheck && pnpm web:typecheck && pnpm runtime:typecheck
```

## Configuration

Copy `.env.example` (local) or `.env.docker.example` (Compose). Provider API keys are never put in files; add them in the web console, where they are encrypted at rest.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection for the API and Prisma |
| `BOOTSTRAP_TOKEN` | One-time token for creating the first owner |
| `SECRETS_MASTER_KEY` | Base64 of 32 random bytes; encrypts stored provider keys |
| `SECRETS_KEY_VERSION` | Version label for the master key (default `v1`) |
| `SECRETS_KEYRING`, `SECRETS_ACTIVE_KEY_VERSION` | Optional key rotation: `v1:<b64>,v2:<b64>` and the version used for new secrets |
| `API_HOST`, `API_PORT`, `WEB_HOST`, `WEB_PORT`, `WEB_ORIGIN`, `API_BASE_URL` | Listening addresses and origins |
| `LOG_LEVEL` | `info` by default |

## Status

| Area | State |
| --- | --- |
| Owner bootstrap, sessions, roles, tenants, projects, audit | Implemented |
| Encrypted provider keys with versioned key rotation | Implemented (re-encryption tool for existing rows not built) |
| OpenAI-compatible gateway, free-only eligibility per model offer | Implemented; no streaming |
| Provider directory (180 entries) with access-type separation and search API | Implemented; no web page yet, no vendor verification yet |
| External-system connections (FreeLLMAPI, LiteLLM, OmniRoute, Bifrost, Ollama and other OpenAI-compatible gateways): declared identity, connection state, per-model cost source | Backend implemented and unit-tested; web screen not built; never run against a live FreeLLMAPI |
| Agents, workflow runs, approvals | Constrained model-only steps; tool bridge and full autonomous project lifecycle not built |
| Execution runtime (Bubblewrap) | Linux only |
| Web console | Basic; no chat, no directory page, no quota dashboard |
| Quota ledger, key/quota dashboard | **Not complete** (a foundation exists in an unmerged pull request) |
| Native Anthropic/Gemini/Cohere/Bedrock connectors, image/audio/video | Not built |
| `/v1/messages` (Claude Code) and `/v1/responses` (Codex) endpoints | Not built |
| Durable chat, desktop chat window, terminal chat | Not built |
| Paid section | Policy decided; not built |
| Automatic setup of agents, skills and environment variables | Not built |
| Signed installers, npm publication, auto-update | Not done |

Optional acceptance runs (not part of `pnpm test`; each needs a dedicated, empty loopback PostgreSQL database whose name ends in `_acceptance`, set via `ACCEPTANCE_DATABASE_URL`): `pnpm acceptance:ecosystem` (API lifecycle, tenant isolation, permissions, key leakage) and `pnpm acceptance:ecosystem-browser` (drives the web screen in Chromium against the real API; needs `playwright`, which is not a dependency, and is skipped if missing). Both use a loopback mock upstream only; no system has been verified against its real service.

Automated tests exist only for the external-system slice (`pnpm test`: identity, permissions, secret redaction, cost eligibility, gateway policy). Everything else is validated with type checks, builds, schema validation and dependency audit only.

## Security

- Provider keys are encrypted server-side and never returned to the browser or written to logs.
- Every model request goes through the central gateway and eligibility policy.
- Runtime actions need scoped authorization and explicit approval.
- Report vulnerabilities per [SECURITY.md](SECURITY.md); data handling is in [PRIVACY.md](PRIVACY.md).

## License

Apache License 2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE). Copyright 2026 Mr. Joe.
