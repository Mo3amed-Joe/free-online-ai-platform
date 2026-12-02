<p align="center">
  <img src="docs/assets/brand/repository-banner.png" alt="Free AI Mr. Joe Platform" width="100%">
</p>

<h1 align="center">
  <img src="docs/assets/brand/free-ai-logo.svg" alt="Free AI Mr. Joe Platform" width="520">
</h1>

<p align="center">
  <strong>Your self-hosted AI workspace. Your providers. Your policies. Your control.</strong>
</p>

<p align="center">
  <a href="https://github.com/online-life/free-ai-platform/actions/workflows/ci.yml"><img src="https://github.com/online-life/free-ai-platform/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-blue.svg" alt="Apache-2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22+">
  <img src="https://img.shields.io/badge/Release-Pre--release-orange" alt="Pre-release">
</p>

> **Pre-release software — not production-certified.** No stable release or npm package has been published. The current repository contains a web console, API, PostgreSQL persistence, provider gateway foundations, a constrained agent/workflow engine, a Linux execution Runtime, system-installation scripts, and an unpublished npm CLI source package. Native desktop applications, complete multi-platform Runtime parity, and several advanced integrations remain under development. See [current status](docs/STATUS.md).

## What it is

**Free AI Mr. Joe Platform** is a self-hosted control plane for AI projects and model providers. Connect eligible provider accounts and API keys, manage model eligibility, route requests through a central policy layer, organize project work, and dispatch explicitly approved execution jobs to a restricted Runtime.

The platform is designed to support user-owned provider credentials and local inference. It does not create free provider quotas, bypass provider limits, or turn paid models into free models.

## Platform foundations

| Area | Current scope |
| --- | --- |
| Provider gateway | Generic OpenAI-compatible remote/local adapters and provider presets |
| Model intelligence | Model registry, eligibility metadata, health and smart selection foundations |
| Agents and workflows | Agent registry/evaluation and constrained model-only workflow steps |
| Projects | Tenant/project foundations, project context and task management |
| Execution | Paired Runtime and restricted Linux execution boundaries |
| Security | Server-side provider secrets, sessions, permissions, audit and policy checks |
| Operations | PostgreSQL, Docker Compose local-evaluation stack, backup/restore scripts |
| CLI | `free-ai` management command; npm source package prepared but unpublished |

See [architecture](docs/ARCHITECTURE.md), [provider ecosystem contracts](docs/PROVIDER-ECOSYSTEM-CONTRACTS.md), and the [product expansion specification](docs/PRODUCT-EXPANSION-SPEC.md) for implementation detail and planned work.

## Provider ecosystem

The repository currently includes presets for OpenRouter, Groq, DeepSeek, Cerebras, Mistral, Fireworks, OpenAI, FreeLLMAPI, LiteLLM, Bifrost, Ollama, and LM Studio. Most cloud presets use the generic OpenAI-compatible protocol; a preset is not proof of a complete native provider integration.

The platform must classify each upstream model independently. Unknown pricing, paid routes, trial credits, and exhausted quotas must not be silently represented as free. Local gateways do not make their upstream models free. Provider usage, quota, terms, and model availability are controlled by their respective providers.

- [Provider setup and execution](docs/13-operations/provider-setup-and-execution.md)
- [FreeLLMAPI integration](docs/integrations/FREELLMAPI.md)
- [Gateway compatibility](docs/integrations/AI-GATEWAY-COMPATIBILITY.md)

## Installation

The current installation paths are intended for local evaluation and require Docker Compose v2.

- **Linux:** Bash, Docker Engine, and Docker Compose v2.
- **macOS:** Bash, Docker Desktop, and Docker Compose v2.
- **Windows 10/11:** PowerShell 7, Docker Desktop, and WSL 2/Linux containers.

Start with the [installation guide](docs/INSTALLATION.md) and the [system installation guide](docs/getting-started/system-installation.md). The current system installers are separate from the npm CLI package.

### npm CLI (not yet published)

The intended package is `free-ai-mr-joe-platform`, with the `free-ai` executable. These commands become available only after npm publication and a stable release:

```bash
npm install --global free-ai-mr-joe-platform
free-ai doctor
free-ai install
```

Do not run the npm install command until the package is visible in the public npm registry. See [npm CLI distribution](docs/NPM-CLI.md).

## Desktop availability

Native Windows, macOS, and Linux desktop application packages are **not present in the current repository**. The web console can be used through the locally installed application stack; this is not the same as a signed native desktop application. Desktop packaging and its update/signing lifecycle remain release work.

## Security and data ownership

- Provider credentials are managed server-side and encrypted by the platform.
- Provider calls must pass through model eligibility, privacy, and project policy checks.
- Unknown model pricing is not treated as free.
- Runtime operations must be explicitly authorized and restricted.
- Installation and uninstall flows must preserve user data unless destructive removal is explicitly requested.

Read [security policy](SECURITY.md), [privacy](PRIVACY.md), [acceptable use](ACCEPTABLE-USE.md), and [threat model](docs/11-security/threat-model.md).

## License and ownership

Copyright 2026 Mr. Joe. Licensed under the [Apache License 2.0](LICENSE). The license permits use, modification, and redistribution subject to its terms, including preservation of required notices and attribution. It does not grant rights to the project's trademarks or imply endorsement. See [NOTICE](NOTICE).

## Documentation

- [Documentation index](docs/README.md)
- [Current release status](docs/STATUS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Installation](docs/INSTALLATION.md)
- [Security](docs/SECURITY.md)
- [Provider contracts](docs/PROVIDER-ECOSYSTEM-CONTRACTS.md)
- [Roadmap](docs/ROADMAP.md)
- [Contributing](CONTRIBUTING.md)

---

<p align="center"><sub>Free AI Mr. Joe Platform · Built for controlled, self-hosted AI work.</sub></p>
