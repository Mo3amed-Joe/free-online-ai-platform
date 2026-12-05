# Architecture

A modular monolith: one API, one web app, one database. The only separate process is the optional execution runtime. There are no microservices; adding one needs an approved architectural decision.

![Architecture overview](../diagrams/architecture-overview.svg)

| Component | Location | Role |
| --- | --- | --- |
| API | `apps/api` | TypeScript (strict). Modules: authentication, authorization, identity, providers, ecosystem, catalog, agents, workflows, projects, execution, secrets, audit, model-intelligence, observability |
| Database | `apps/api/prisma` | PostgreSQL via Prisma. Row-level security; append-only `audit_logs` |
| Web console | `apps/web` | Vanilla JS, no framework. `build.mjs` copies sources to `dist`; `server.mjs` serves them |
| Desktop shell | `apps/desktop` | Electron. Installs/starts the platform with the CLI and opens the web console |
| CLI | `packages/cli`, `scripts/free-ai` | `free-ai` lifecycle commands over Docker Compose |
| Runtime | `services/ai-runtime` | Bubblewrap process sandbox for execution jobs (Linux) |
| Shared | `packages/shared`, `contracts`, `config` | Types and schemas |

## The ecosystem model

![Platform ecosystem](../diagrams/platform-ecosystem.svg)

The directory separates **what a thing is** so it is never confused with where models come from:

| Access type | Examples | Notes |
| --- | --- | --- |
| Provider that issues you a key | OpenAI, Groq, Mistral, DeepSeek | You create the account and paste the key |
| Access platform | OpenCode Zen | Platform-set limits and terms |
| Gateway software you run | FreeLLMAPI, LiteLLM, OmniRoute, Bifrost | You supply upstream keys; may not claim SELF_HOSTED |
| Local model server | Ollama, LM Studio, vLLM | May claim SELF_HOSTED |
| Coding client | Claude Code, Codex CLI, Cline | Consumes an endpoint; not a model source |
| API-management / MCP gateway | Kong, Tyk, MCP Context Forge | Infrastructure; not a model source |

A connection's identity is the type you **declare** (`metadata.gatewayFlavor`), not something inferred from its URL or key. Detection never verifies identity.

## Request path

See [Free-first routing](routing.md).

## Desktop

![Desktop overview](../diagrams/desktop-overview.svg)
