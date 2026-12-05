<p align="center">
  <img src="assets/brand/repository-banner.svg" alt="Free Online AI Platform: provider keys, gateways, local runtimes and access platforms routed through a free-first router to agents and apps" width="100%">
</p>

<h1 align="center">Free Online AI Platform</h1>

<p align="center"><strong>A self-hosted, free-first control plane that connects the AI model sources you already have, keeps routing inside a free-only policy, and runs agents on your projects.</strong></p>

<p align="center">
  <a href="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml"><img src="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <img src="https://img.shields.io/badge/Runtime-Node.js%2022-339933?logo=node.js&logoColor=white" alt="Node.js 22 runtime">
  <img src="https://img.shields.io/badge/Release-Pre--release-orange" alt="Pre-release">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/USER-GUIDE.md">User guide</a> ·
  <a href="docs/README.md">Documentation</a> ·
  <a href="#status">Status</a> ·
  <a href="docs/architecture/README.md">Architecture</a> ·
  <a href="docs/providers/catalog.md">Provider directory</a> ·
  <a href="SECURITY.md">Security</a>
</p>

> **Pre-release.** No stable version, npm package or signed installer is published. [Status](#status) says exactly what works, what is partial and what is not built. PostgreSQL 16 migrations, tenant RLS, quota concurrency and provider-management HTTP flows have been acceptance-tested locally; upstream AI services remain mock-tested only, so no live vendor integration or free quota is claimed.

## Why

Free AI capacity is scattered across provider keys, gateways, access platforms and local runtimes, each with its own limits and terms. This platform gives you one place to connect them, see which models are really free, and route work only to eligible ones, without ever falling back to a paid model unnoticed.

- **Free first.** Only model offers with verified free (or local) cost class are routed by default. Unknown, trial and paid offers are blocked, and a free route never silently falls back to paid.
- **Paid is optional and separate.** Planned as its own section with its own opt-in, budget and accounting. Not built.
- **Honest capacity.** It combines the legitimate free quotas you hold and reports measured usage only. It does not create accounts, rotate identities or chain gateways to evade quotas or terms.
- **Your keys, your machine.** Keys are encrypted server-side and never returned to the browser.

## Screens

| Dark | Light |
| --- | --- |
| <img src="docs/images/console-signed-out-dark.png" alt="Signed-out console, dark theme"> | <img src="docs/images/console-signed-out-light.png" alt="Signed-out console, light theme"> |

<p align="center">
  <img src="docs/images/console-signed-out-mobile-dark.png" alt="Signed-out console at 390 px width, dark theme" width="240">
  &nbsp;
  <img src="docs/images/console-signed-out-mobile-light.png" alt="Signed-out console at 390 px width, light theme" width="240">
</p>

*Captured from the real web build in its signed-out state. Workspace screens need a running API and database; they are not mocked here.*

### How the platform connects

<p align="center"><img src="docs/images/ecosystem-connection-map.svg" alt="Direct providers, hosted gateways, self-hosted gateways and local runtimes connect through one governed platform" width="100%"></p>

The [user guide](docs/USER-GUIDE.md) includes illustrated installation paths for Linux, macOS and Windows, connection steps, terminal operations and the model-routing lifecycle. Authored diagrams explain the architecture; they are not screenshots of a live provider connection.

<p align="center"><img src="docs/images/provider-icon-system.svg" alt="Provider monograms, connector categories and separate integration verification states" width="100%"></p>

Provider marks are colour-coded identifiers; verification and free-cost eligibility are always shown separately. See the [brand guide](docs/branding/README.md) for the visual rules.

## Features

| Feature | Status |
| --- | --- |
| Owner bootstrap, sessions, roles, tenants, projects, audit | Implemented |
| Encrypted provider keys with versioned key rotation | Implemented |
| OpenAI-compatible gateway with free-only eligibility per model offer | Implemented, including SSE streaming (mock-tested) |
| Automatic model selection with fallback (`POST /api/v1/projects/{id}/ai/execute`) | Implemented; fallback only on retryable errors and before any output |
| Native Anthropic, Gemini, Cohere, Bedrock adapters | Implemented; mock-tested only, never run against the real services |
| `/v1/messages` and `/v1/responses` compatibility endpoints | Implemented; mock-tested only |
| Durable conversations API (`/api/v1/projects/{id}/conversations`, per user and project) | Implemented; migration `0018` applied in PostgreSQL 16 acceptance run; API behavior remains unit/mock-tested |
| Project-scoped API tokens for the compatibility endpoints | Implemented; migration `0017` applied in PostgreSQL 16 acceptance run; token behavior unit-tested |
| PostgreSQL provider quota counters | Implemented; 11 acceptance checks passed across 4 processes; reservations have no per-reservation ID or expiry yet |
| **AI Ecosystem** screen: add, test, discover models, enable, edit, rotate key, disconnect | 49/49 HTTP acceptance checks passed on PostgreSQL 16 using a loopback mock upstream |
| Per-model cost class and routing decision record | Implemented |
| Provider directory (180 entries) with access-type separation and search API | Implemented; directory only |
| Local runtime and coding-agent detection | Implemented; detect only, starts nothing |
| Agents, workflow runs, approvals | Partial (model-only steps) |
| Sandboxed execution runtime | Partial (Linux, Bubblewrap) |
| Desktop shell (Electron) | Partial (unsigned, not published) |
| Desktop app: bundled CLI, connect to a remote server, hardened Electron settings | Implemented; unit-tested; never built or run on any OS |
| MCP server (`POST /p/{projectId}/v1/mcp`, one `chat` tool through the free-only router) | Implemented; unit-tested only |
| Image generation through OpenAI-compatible endpoints (adapter operation `IMAGE`) | Implemented; mock-tested only; no console screen |
| Audio, transcription, video, coding-agent execution, paid section | **Not built** |

Full matrix with notes: [docs/overview/status.md](docs/overview/status.md). PostgreSQL evidence and known database limitations: [migration verification record](docs/development/migrations.md).

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    W[Web console]
    D[Desktop shell]
    C[free-ai CLI]
  end
  subgraph Platform["Modular monolith"]
    A[API]
    G[Unified gateway<br/>free-only policy]
    S[(PostgreSQL<br/>RLS + audit)]
    R[Runtime sandbox]
  end
  subgraph Sources["Model sources"]
    K[Provider keys]
    GW[Gateways]
    L[Local runtimes]
    P[Access platforms]
  end
  W --> A
  D --> A
  C --> A
  A --> S
  A --> G
  A --> R
  G --> K
  G --> GW
  G --> L
  G --> P
```

More: [architecture](docs/architecture/README.md) · [free-first routing](docs/architecture/routing.md) · [security architecture](docs/security/README.md).

![Platform ecosystem](docs/diagrams/platform-ecosystem.svg)

## Ecosystem

The directory classifies **180 services** into access types so a key-issuing provider is never confused with a gateway or a local runtime. A directory entry is information, **not support**: support means a connection that passed a real test.

| Access type | Count | Examples |
| --- | ---: | --- |
| Providers that issue you an API key | 92 | OpenAI, Groq, Mistral, DeepSeek, OpenRouter, Together AI |
| Access platforms | 1 | OpenCode Zen |
| Gateway software you run | 42 | FreeLLMAPI, LiteLLM, OmniRoute, Bifrost |
| Local model servers | 11 | Ollama, LM Studio, vLLM, llama.cpp |
| Coding clients | 17 | Claude Code, Codex CLI, Cline, Goose |
| API-management and MCP gateways | 6 | Kong AI Gateway, Tyk, MCP Context Forge |
| Unclassified | 11 | AI Horde, GitHub Models, Pollinations |

19 entries have a ready-made connection preset for the generic OpenAI-compatible adapter. Browse everything: [docs/providers/catalog.md](docs/providers/catalog.md), or on a running instance `GET /api/v1/catalog/providers?accessModel=PLATFORM_ACCESS&q=zen`.

### Model routing

Requests name an explicit provider and model; the gateway authenticates, checks the free-only policy and provider health, calls the adapter and records the decision. Details and diagram: [docs/architecture/routing.md](docs/architecture/routing.md). Automatic selection and fallback exist; budgets are not built.

### Gateways, local models, API keys

- [Gateways](docs/gateways/README.md): FreeLLMAPI, LiteLLM, OmniRoute, Bifrost and other OpenAI-compatible gateways. You run them; the platform never installs or starts them.
- [Local models](docs/local-models/README.md): Ollama, LM Studio, vLLM and others on loopback ports; detection only.
- [API keys](docs/security/README.md#credential-handling): typed once, encrypted with AES-256-GCM, never returned.
- [Coding agents](docs/coding-agents/README.md): detection only. [Media](docs/media/README.md) and [MCP](docs/mcp/README.md): planned.

## Quick start

The current end-user path is Docker Compose on one host. Follow the [cross-platform user guide](docs/USER-GUIDE.md) for the exact Linux, macOS, Windows PowerShell and WSL 2 steps.

Linux/macOS/WSL:
```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
./scripts/free-ai doctor
./scripts/free-ai install
./scripts/free-ai url
```

Windows PowerShell 7 (with Docker Desktop Linux containers and WSL 2):
```powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
.\scripts\free-ai.ps1 doctor
.\scripts\free-ai.ps1 install
.\scripts\free-ai.ps1 url
```

## Configuration

Copy `.env.example` (local) or `.env.docker.example` (Compose). Provider API keys never go in files; add them in the console.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection |
| `BOOTSTRAP_TOKEN` | One-time token for the first owner |
| `SECRETS_MASTER_KEY` | Base64 of 32 random bytes; encrypts stored keys |
| `SECRETS_KEY_VERSION`, `SECRETS_KEYRING`, `SECRETS_ACTIVE_KEY_VERSION` | Versioning and rotation |
| `API_HOST`, `API_PORT`, `WEB_HOST`, `WEB_PORT`, `WEB_ORIGIN`, `API_BASE_URL` | Addresses and origins |
| `LOG_LEVEL` | `info` by default |

All variables: [docs/configuration](docs/configuration/README.md).

## Security

- Keys are encrypted server-side, never returned to the browser, logs or audit records.
- Tenant isolation with PostgreSQL row-level security; append-only audit log.
- Sessions with CSRF protection; role-based permissions; every model request goes through the gateway policy.
- Execution runs in a sandbox with scoped authorization and approval.

Details and limits: [docs/security](docs/security/README.md). Report vulnerabilities per [SECURITY.md](SECURITY.md); data handling in [PRIVACY.md](PRIVACY.md).

## Development and tests

```bash
pnpm install --frozen-lockfile
pnpm typecheck && pnpm web:typecheck && pnpm runtime:typecheck
pnpm test                        # focused security, permission, secret-leak and integration tests (mock based)
```

PostgreSQL 16 acceptance evidence is recorded in [migrations](docs/development/migrations.md): 27 RLS checks, 11 quota checks and 49 HTTP ecosystem checks passed; the ecosystem upstream is a loopback mock. Reproduction scripts require a dedicated disposable loopback database named `*_acceptance`. See [Development](docs/development/README.md).

## Status

| Area | State |
| --- | --- |
| Owner bootstrap, sessions, roles, tenants, projects, audit | Implemented |
| Encrypted provider keys, key rotation | Implemented (no re-encryption tool for existing rows) |
| OpenAI-compatible gateway, free-only eligibility | Implemented; streaming mock-tested |
| Provider directory, integration records, cost classes | Implemented; no vendor verification |
| AI Ecosystem screen, detection, routing decision record | HTTP acceptance-tested on PostgreSQL 16 with a loopback mock; no real FreeLLMAPI, Ollama or vendor connection verified |
| Agents, workflow runs, approvals | Constrained model-only steps |
| Execution runtime (Bubblewrap) | Linux only |
| Web console | Partial; no chat window |
| Declared limits and measured usage per connection (AI Ecosystem → card) | Implemented; local counters acceptance-tested; provider-native remaining quota is not synchronized |
| Audio, transcription, video | Not built |
| MCP client library (allow-listed tools, SSRF-guarded; mock-tested) | Implemented |
| MCP server registry API (per-project servers, stored tool allow-lists; mock-tested) | Implemented; migration `0019` applied in PostgreSQL 16 acceptance run; no console screen |
| MCP registry screen, per-call approvals, authenticated MCP servers | Not built |
| `free-ai chat` one-shot prompt through a running platform with a project API token | Implemented; tested against a mock server |
| Chat page in the web console and desktop app (persistent conversations) | Implemented; rendering unit-tested; not run against a live API; no streaming, attachments or export |
| Interactive terminal chat | Not built |
| Paid section | Policy decided; not built |
| Automatic setup of agents, skills, environment variables | Not built |
| Signed installers, npm publication, auto-update | Not done |

## Roadmap

In order of dependency, subject to owner approval of each slice: redesign quota reservations as expiring idempotent records; close Providers console gaps; verify selected gateways and local runtimes against real instances; add coding-agent execution with sandbox and approvals; complete MCP console and per-call approvals; media; the separate paid section; clean-machine Docker/Native installation, backup-script, upgrade and recovery tests; signed installers and npm publication.

## Contributing

See [docs/contributing](docs/contributing/README.md). Keep changes small, never commit secrets, and report only what you actually ran.

## Documentation

[User guide (English)](docs/USER-GUIDE.md) · [دليل المستخدم بالعربية](docs/USER-GUIDE.ar.md) · [Documentation index](docs/README.md) · [Brand and design system](docs/branding/README.md) · [API](docs/api/README.md) · [Troubleshooting](docs/troubleshooting/README.md)

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Copyright 2026 Mr. Joe.
