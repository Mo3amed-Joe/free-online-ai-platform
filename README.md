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
  <a href="docs/USER-GUIDE.md">Complete user guide</a> ·
  <a href="#connect-ai-sources">Connect AI sources</a> ·
  <a href="#terminal-commands">Terminal commands</a> ·
  <a href="docs/STATUS.md">Release status</a>
</p>

> **PRE-RELEASE — NOT PRODUCTION-CERTIFIED.** The repository contains a self-hosted API, web console, PostgreSQL persistence, provider gateway foundations and source-evaluation setup scripts. The npm package is not published, desktop installers are not certified, and live vendor inference has not been verified. Review [what is implemented and what remains](docs/STATUS.md) before using this for important workloads.

## What this platform does

Connect AI services you already have — direct provider APIs, hosted gateways, self-hosted gateways and local model runtimes — then manage their credentials, models, projects and routing policies from one place.

- **One integration workspace:** organize provider connections, gateway endpoints and local runtimes.
- **Model-aware routing:** evaluate model eligibility and route according to configured policy.
- **Free-first safeguards:** paid, trial and unknown-cost offers must not be treated as free; no silent paid fallback.
- **Credential protection:** provider secrets are stored server-side using the platform's encryption facilities.
- **Governed execution foundations:** project, permission and approval controls are part of the platform design.
- **Self-hosted operation:** the current evaluation stack uses Docker Compose and PostgreSQL.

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

The supported repository workflow is currently a **source-evaluation installation**. It requires Docker Compose v2 and uses the scripts in the repository. It is not yet a signed one-click installer or a published npm package.

### Requirements

| Operating system | Required tools |
| --- | --- |
| Linux | Docker Engine, Docker Compose v2, Git, OpenSSL and curl |
| macOS | Docker Desktop with Linux containers, Docker Compose v2, Git and a terminal |
| Windows 10/11 | PowerShell 7, Git, Docker Desktop using Linux containers and WSL 2 integration |

The API, web console and PostgreSQL run as containers. Windows/macOS installation does not mean the execution Runtime is native on those systems; the current sandbox Runtime is Linux-based. See [system requirements and limitations](docs/USER-GUIDE.md#1-choose-how-to-run-the-platform).

### Linux

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
chmod +x scripts/free-ai
./scripts/free-ai doctor
./scripts/free-ai install
./scripts/free-ai url
```

### macOS

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
chmod +x scripts/free-ai
./scripts/free-ai doctor
./scripts/free-ai install
./scripts/free-ai url
```

Keep Docker Desktop running while using the platform.

### Windows PowerShell

```powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
.\scripts\free-ai.ps1 doctor
.\scripts\free-ai.ps1 install
.\scripts\free-ai.ps1 url
```

If local script execution is blocked, use a process-scoped policy change rather than changing the machine-wide policy:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\free-ai.ps1 install
```

### First launch

1. Open the local URL printed by the command.
2. Complete the first-owner bootstrap screen.
3. Retrieve the one-time bootstrap token from the private `.env` file as described in the [first-launch guide](docs/USER-GUIDE.md#2-first-launch-and-owner-setup).
4. Create the owner account and store the generated credentials securely.
5. Remove the bootstrap token after setup; preserve a secure backup of the encryption master key.

Never commit `.env`, API keys, passwords, bootstrap tokens or encryption keys.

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

The complete illustrated walkthrough, supported fields, terminal operations and troubleshooting steps are in the [English user guide](docs/USER-GUIDE.md).

### Provider and connector identity

The visual system uses distinct colours and compact monograms to help users scan provider cards and model lists. The platform must show these concepts independently:

- **Provider:** who operates the upstream model/API.
- **Connector:** how the platform communicates with it (native adapter, OpenAI-compatible endpoint, gateway or local runtime).
- **Integration state:** configured, untested, verified, degraded or disconnected.
- **Model state:** discovered, available, unavailable or unknown.
- **Cost class:** verified free, limited free, trial, paid, self-hosted or unknown.

A discovered model is not necessarily callable. A successful health check is not the same as a successful authenticated inference request. Provider quotas, pricing, regions and terms can change.

## Terminal commands

After cloning the repository, use the matching script for your shell.

| Command | Linux / macOS | Windows PowerShell | Purpose |
| --- | --- | --- | --- |
| Diagnose | `./scripts/free-ai doctor` | ` .\scripts\free-ai.ps1 doctor` | Check prerequisites and service health |
| Install / start | `./scripts/free-ai install` | ` .\scripts\free-ai.ps1 install` | Build and start the evaluation stack |
| Status | `./scripts/free-ai status` | ` .\scripts\free-ai.ps1 status` | Show containers and health |
| Stop | `./scripts/free-ai stop` | ` .\scripts\free-ai.ps1 stop` | Stop services; preserve database volume |
| Restart | `./scripts/free-ai restart` | ` .\scripts\free-ai.ps1 restart` | Restart API and web |
| Logs | `./scripts/free-ai logs` | ` .\scripts\free-ai.ps1 logs` | Follow service logs |
| Backup | `./scripts/free-ai backup` | ` .\scripts\free-ai.ps1 backup` | Create and verify a database backup |
| URL | `./scripts/free-ai url` | ` .\scripts\free-ai.ps1 url` | Print the local console URL |
| Configuration | `./scripts/free-ai config` | ` .\scripts\free-ai.ps1 config` | Validate Docker Compose |
| Uninstall | `./scripts/free-ai uninstall` | ` .\scripts\free-ai.ps1 uninstall` | Remove app files; preserve database volume |

For command details and troubleshooting, see [Terminal and operations](docs/USER-GUIDE.md#7-terminal-operations-and-maintenance).

## Screenshots and visual assets

The repository includes the brand banner, logo assets and architecture/installation diagrams shown above. The diagrams explain intended flows; they are not evidence of a live provider connection. Add screenshots only when captured from a reproducible, real application build, with secrets and personal data removed. Do not use mock screens as proof of implemented functionality.

## Current status and important limits

- **Release:** pre-release; no production certification or stable release.
- **npm CLI:** source exists, but the package is not published. Do not use `npm install -g free-online-ai-platform` yet.
- **Desktop:** packaging targets exist, but installers are not yet certified for end users.
- **Provider integrations:** most catalog presets use generic compatibility paths; live vendor verification is not established.
- **Runtime:** Linux-focused execution foundations; not a cross-platform native execution environment.
- **High availability:** Kubernetes, multi-node failover and production HA are not supported release claims.

Read the [release status and evidence](docs/STATUS.md) before deployment.

## Documentation

- [Complete English user guide](docs/USER-GUIDE.md)
- [Installation and first launch](docs/getting-started/system-installation.md)
- [Documentation index](docs/README.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Provider setup and execution](docs/13-operations/provider-setup-and-execution.md)
- [Provider presets and gateway connectors](docs/integrations/PROVIDER-PRESETS.md)
- [Security policy](SECURITY.md)
- [Privacy policy](PRIVACY.md)
- [Release status](docs/STATUS.md)
- [Contributing](CONTRIBUTING.md)

## License

Licensed under the [Apache License, Version 2.0](LICENSE). Copyright 2026 Mr. Joe. The license permits use, modification and redistribution subject to its terms and required notices; it does not grant rights to project trademarks or imply endorsement. See [NOTICE](NOTICE).
