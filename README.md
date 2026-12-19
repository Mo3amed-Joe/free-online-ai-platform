<p align="center">
  <img src="docs/assets/brand/repository-banner.svg" alt="Free Online AI Platform — one control plane for connected AI providers, gateways and local runtimes" width="100%">
</p>

<h1 align="center">Free Online AI Platform</h1>

<p align="center"><strong>One self-hosted control plane for connecting AI APIs, model gateways and local runtimes — with policy-aware model selection and a unified workspace.</strong></p>

<p align="center">
  <a href="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml"><img src="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-blue.svg" alt="Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22 or newer">
  <img src="https://img.shields.io/badge/Release-Pre--release-orange" alt="Pre-release">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#connect-ai-sources">Connect AI sources</a> ·
  <a href="#command-reference">Commands</a> ·
  <a href="docs/STATUS.md">Release status</a>
</p>

> **PRE-RELEASE — NOT PRODUCTION-CERTIFIED.** The repository contains a self-hosted API, web console, PostgreSQL persistence, provider gateway foundations and an npm-managed CLI (`free-ai`). The npm package is not published, desktop installers are not certified, and live vendor inference has not been verified. Review [what is implemented and what remains](docs/STATUS.md) before using this for important workloads.

## What this platform does

Connect AI services you already have — direct provider APIs, hosted gateways, self-hosted gateways and local model runtimes — then manage their credentials, models, projects and routing policies from one place.

- **One integration workspace:** organize provider connections, gateway endpoints and local runtimes.
- **Model-aware routing:** evaluate model eligibility and route according to configured policy.
- **Free-first safeguards:** paid, trial and unknown-cost offers must not be treated as free; no silent paid fallback.
- **Credential protection:** provider secrets are stored server-side using the platform's encryption facilities.
- **Governed execution foundations:** project, permission and approval controls are part of the platform design.
- **Self-hosted operation:** installed and managed with one npm CLI (`free-ai`); PostgreSQL is the only external dependency. No Docker.

A provider preset or directory entry is not proof of a completed integration, a working credential, live model access or a free quota. Verify each connection and the provider's current terms.

## See how the platform fits together

### Installation paths

<p align="center"><img src="docs/images/installation-paths.svg" alt="Linux, macOS and Windows installation paths converge on the same local platform" width="100%"></p>

### AI provider and gateway connections

<p align="center"><img src="docs/images/ecosystem-connection-map.svg" alt="Direct AI providers, hosted gateways, self-hosted gateways and local runtimes connect to the platform" width="100%"></p>

### Provider, connector and model identity

<p align="center"><img src="docs/images/provider-icon-system.svg" alt="Colour-coded provider marks and separate connector and verification states" width="100%"></p>

Provider marks are first-party visual identifiers, not official vendor logos. Connector type, connection verification, model availability and pricing eligibility are separate states. A green or coloured provider mark must never be interpreted as proof that a connection is verified or free.

### Model routing lifecycle

<p align="center"><img src="docs/images/model-routing-lifecycle.svg" alt="Model routing lifecycle from request and policy checks to provider selection and recorded outcome" width="100%"></p>

## Quick start

Requirements (Linux, macOS and Windows): **Node.js 22+**, **npm**, and a **PostgreSQL** server you control (local or remote). The CLI never installs PostgreSQL, never downloads AI models and never uses Docker.

```bash
npm install --global free-online-ai-platform   # not published yet; see "Current status"
free-ai install --admin-database-url "postgresql://admin:PASSWORD@127.0.0.1:5432/free_ai_platform"
free-ai start
free-ai url                                      # open the web console
free-ai config get BOOTSTRAP_TOKEN --reveal      # one-time first-owner setup token
```

`install` uses the admin URL once (it is not stored) to create a restricted `freeai_app` role, applies database migrations and writes a private configuration file with generated secrets. If you already have a restricted role, pass `--database-url` instead. The application refuses to run as a PostgreSQL superuser or `BYPASSRLS` role because that would disable tenant isolation.

After first-owner setup, remove nothing from the database; keep a secure copy of `SECRETS_MASTER_KEY` (`free-ai config get SECRETS_MASTER_KEY --reveal`), because encrypted provider keys cannot be recovered without it. Never commit configuration files, API keys, passwords or tokens.

### From source

```bash
pnpm install --frozen-lockfile
pnpm cli:build
node packages/cli/bin/free-ai.js install --admin-database-url "postgresql://..."
node packages/cli/bin/free-ai.js start
```

## Connect AI sources

The platform distinguishes several source types because they have different connection and operational requirements.

| Source type | What you provide | Examples |
| --- | --- | --- |
| Direct provider API | Provider API key and documented API endpoint | OpenAI, Anthropic, Google AI, Groq, Mistral |
| Hosted AI gateway | Gateway API key and base URL | OpenRouter and compatible gateway services |
| Self-hosted gateway | Your gateway URL, credentials and network access | LiteLLM, Bifrost, OmniRoute |
| Local model runtime | Local endpoint and model identifier | Ollama, LM Studio, vLLM, SGLang |
| Access platform / catalog | Platform-specific connection details, where supported | Provider directories and model catalogs |

### Connection workflow

1. Open the AI Ecosystem or provider-connection area in the web console.
2. Select the source type; do not choose a connector solely because its name appears in a catalog.
3. Enter the provider's documented base URL, API key and any required account or region metadata.
4. Save the connection and run the available connection test.
5. Discover models and inspect each model's availability, capabilities and cost classification.
6. Select eligible models for a project or routing policy.
7. Send a controlled test request and inspect the recorded outcome.

Run `free-ai doctor` if a connection cannot be created.

### Provider and connector identity

The visual system uses distinct colours and compact monograms to help users scan provider cards and model lists. The platform must show these concepts independently:

- **Provider:** who operates the upstream model/API.
- **Connector:** how the platform communicates with it (native adapter, OpenAI-compatible endpoint, gateway or local runtime).
- **Integration state:** configured, untested, verified, degraded or disconnected.
- **Model state:** discovered, available, unavailable or unknown.
- **Cost class:** verified free, limited free, trial, paid, self-hosted or unknown.

A discovered model is not necessarily callable. A successful health check is not the same as a successful authenticated inference request. Provider quotas, pricing, regions and terms can change.

## Command reference

| Command | Purpose |
| --- | --- |
| `free-ai install` | Configure, create the restricted DB role, migrate (`--admin-database-url`, `--database-url`, `--api-port`, `--web-port`) |
| `free-ai start` / `stop` / `restart` | Run API and web under a supervisor that restarts crashed services |
| `free-ai status` | Supervisor, API and web health (non-zero exit when unhealthy) |
| `free-ai update` | Update from npm with a verified pre-update backup and automatic rollback of the application files (`--check`, `--no-backup`) |
| `free-ai rollback` | Reinstall the version recorded before the last update |
| `free-ai doctor` | Check Node/npm, database role safety, tools, configuration and available updates |
| `free-ai logs [api\|web]` | Show or follow service logs (`--lines N`, `--follow`) |
| `free-ai config` | `show`, `get KEY [--reveal]`, `set KEY VALUE`, `path` |
| `free-ai backup` / `restore` | Verified PostgreSQL backup / restore into a new empty database (needs `pg_dump`, `pg_restore`, `psql`) |
| `free-ai uninstall` | Remove the npm package; `--purge` also deletes local configuration, keys and logs. The database is never dropped |

Local data lives in `%LOCALAPPDATA%\FreeAI` (Windows), `~/Library/Application Support/FreeAI` (macOS) or `~/.local/share/free-ai` (Linux); override with `FREE_AI_HOME`. Updates replace only the npm package, so configuration, provider keys and project data are preserved.

Backups and restores need a dedicated PostgreSQL role with `BYPASSRLS` (tenant tables use forced row-level security): `free-ai config set BACKUP_DATABASE_URL <url>`. Database migrations are forward-only; `rollback` reverts application files, not the schema, which is why `update` takes a backup first.

## Screenshots and visual assets

The repository includes the brand banner, logo assets and architecture/installation diagrams shown above. The diagrams explain intended flows; they are not evidence of a live provider connection. Add screenshots only when captured from a reproducible, real application build, with secrets and personal data removed. Do not use mock screens as proof of implemented functionality.

## Current status and important limits

- **Release:** pre-release; no production certification or stable release.
- **npm CLI:** the Docker-free CLI is implemented in `packages/cli` but not yet published or verified on a clean machine; install from source until the first release.
- **Desktop:** packaging targets exist, but installers are not yet certified for end users.
- **Provider integrations:** most catalog presets use generic compatibility paths; live vendor verification is not established.
- **Runtime:** Linux-focused execution foundations; not a cross-platform native execution environment.
- **High availability:** Kubernetes, multi-node failover and production HA are not supported release claims.

Read the [release status and evidence](docs/STATUS.md) before deployment.

## Documentation

- [Release status — what works and what does not](docs/STATUS.md)
- [Security policy](SECURITY.md)
- [Privacy policy](PRIVACY.md)

## License

Licensed under the [Apache License, Version 2.0](LICENSE). Copyright 2026 Mr. Joe. The license permits use, modification and redistribution subject to its terms and required notices; it does not grant rights to project trademarks or imply endorsement. See [NOTICE](NOTICE).
