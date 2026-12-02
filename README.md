<p align="center">
  <img src="docs/assets/brand/repository-banner.svg" alt="Free Online AI Platform brand banner" width="100%">
</p>

<h1 align="center"><img src="docs/assets/brand/free-ai-logo.svg" alt="Free Online AI Platform" width="520"></h1>

<p align="center">
  <strong>One workspace for free AI models, providers, agents, projects and controlled execution.</strong>
</p>

<p align="center">
  <a href="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml"><img src="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI workflow status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-blue.svg" alt="Apache License 2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22 or newer">
  <img src="https://img.shields.io/badge/Release-Pre--release-orange" alt="Pre-release">
</p>

> **PRE-RELEASE — NOT PRODUCTION-CERTIFIED.** The current source contains an API, web console, PostgreSQL persistence, provider gateway foundations, a constrained agent/workflow engine, Linux-only execution Runtime, native Node.js service processes and an unpublished npm CLI. An initial Electron desktop shell and cross-platform packaging workflow are now present; installers remain unsigned and are not yet production-certified. No stable release has been published. See [current release status](docs/STATUS.md).

## Product identity

- Product and project: **Free Online AI Platform**
- npm package (planned; registry ownership not yet verified): `free-online-ai-platform`
- Terminal command: `free-ai`
- GitHub repository target: [online-life/free-online-ai-platform](https://github.com/online-life/free-online-ai-platform)
- Copyright: **Copyright 2026 Mr. Joe**
- License: **Apache-2.0**

The GitHub repository has been renamed successfully to [online-life/free-online-ai-platform](https://github.com/online-life/free-online-ai-platform). The npm package name is a separate registry resource: verify its availability and ownership in npm before attempting first publication. The package is not published yet.

## What it is

Free Online AI Platform is a self-hostable AI control plane for connecting eligible model providers, managing user-owned API credentials, selecting models under billing/privacy/quota policies, organizing projects and agents, and dispatching explicitly approved work to a restricted Runtime.

It is designed to connect provider APIs and compatible AI gateways through controlled adapters. A connector or provider preset is not proof that every upstream model is free, available, or compatible.

## Current implementation

| Area | Current state |
| --- | --- |
| Identity and projects | First-owner bootstrap, sessions, tenant/project APIs and permission-checked project access |
| Provider gateway | Generic OpenAI-compatible remote/local adapters and provider presets |
| Model routing | Eligibility metadata, privacy and free/self-hosted policy foundations |
| Usage and quotas | Provider usage metadata exists; a complete reconciled per-user/per-key quota ledger is not complete |
| Agents and workflows | Constrained model-only workflow steps; tool bridge and full durable orchestration remain incomplete |
| Runtime | Paired worker foundations, Linux workspace operations and explicitly approved Bubblewrap process execution |
| Persistence | PostgreSQL and Prisma migrations |
| Web | Responsive web console and public site |
| Installation | native per-user Node.js process management through the CLI; stable npm installer is pending publication |
| npm | Source CLI exists; npm publication and clean-host install verification are pending |
| Desktop | Electron shell and Windows NSIS/macOS DMG+ZIP/Linux AppImage+DEB+RPM build targets; unsigned and awaiting clean-machine validation |

See [architecture](docs/ARCHITECTURE.md), [current status](docs/STATUS.md), and the [product expansion specification](docs/PRODUCT-EXPANSION-SPEC.md).

## Provider ecosystem

The searchable ecosystem inventory includes coding-agent clients, hosted aggregators, self-hosted gateways, direct providers, inference providers, cloud AI platforms, local model servers, multimodal APIs and API-management gateways. The application inventory is maintained in `apps/web/src/provider-ecosystem-catalog.js`; see [provider ecosystem and connector coverage](docs/integrations/PROVIDER-PRESETS.md). Executable presets remain a smaller verified subset. Most cloud providers currently use the generic OpenAI-compatible adapter; this is not a complete native integration for every provider.

The platform must classify every model offer independently as permanent free, limited free, trial, paid, self-hosted or unknown. Unknown pricing is never treated as free. Quotas, rate limits, regional access, terms and model availability are controlled by upstream providers.

- [Provider setup and execution](docs/13-operations/provider-setup-and-execution.md)
- [FreeLLMAPI integration](docs/integrations/FREELLMAPI.md)
- [Gateway compatibility](docs/integrations/AI-GATEWAY-COMPATIBILITY.md)
- [Provider ecosystem contracts](docs/PROVIDER-ECOSYSTEM-CONTRACTS.md)

## Installation

The native installer runs the API and web console as per-user Node.js processes. It requires Node.js 22+ with npm and a separately managed PostgreSQL 16+ service configured with DATABASE_URL; the CLI provisions its pinned pnpm runtime privately. No container runtime, image, orchestration project or managed container volume is part of the product. The current execution sandbox remains Linux-only; native Windows/macOS sandbox parity is a separate release gate.

### npm CLI — publication pending

The planned package is `free-online-ai-platform`, exposing the `free-ai` command. The package is not published yet. After verifying npm name availability/ownership and completing the stable-release gates, the intended commands are:

```bash
npm install --global free-online-ai-platform
free-ai doctor
free-ai install
```

One-time CLI help:

```bash
npx free-online-ai-platform --help
```

Do not run these install commands until the package is visible in the public npm registry. See [npm CLI distribution](docs/NPM-CLI.md).

## Desktop application

An initial Electron desktop shell is available in source at `apps/desktop`, with a CI matrix for Windows NSIS, macOS DMG/ZIP and Linux AppImage/DEB/RPM packaging. The shell bootstraps the `free-ai` npm CLI and delegates to the native process manager. The API and web console run as per-user Node.js processes; PostgreSQL is a separately managed host service. `free-ai url` and `free-ai api-url` report the configured loopback endpoints. CI artifacts are unsigned; secure OS credential storage, code signing/notarization, auto-update/rollback and clean-machine smoke checks remain release blockers. See the [desktop guide](apps/desktop/README.md).

## Security and data ownership

- Provider credentials are stored server-side; raw secrets must never be exposed to browser code or logs.
- Every model request must pass the central gateway and model eligibility/policy checks.
- Paid, trial and unknown-billing routes must not be silently counted as free.
- Runtime operations require scoped authorization and explicit approval.
- Never use account creation, credential rotation or gateway chaining to evade provider quotas, identity checks or terms.
- Back up PostgreSQL and the exact encryption master key before upgrades.

Read [security policy](SECURITY.md), [privacy policy](PRIVACY.md), and [threat model](docs/20-security/threat-model.md).

## Release and distribution

The release pipeline is designed around a version-matched Git tag, a reproducible source archive, SHA-256 verification, a draft GitHub Release, and npm Trusted Publishing through GitHub Actions OIDC. A published npm package requires the npm-side trusted publisher to be configured for the exact repository, workflow filename and GitHub environment. npm provenance is generated by trusted publishing; a source archive checksum is not a publisher signature.

No stable release is published. Do not create a release tag or publish the package until npm package ownership, clean-host installation, platform validation, release evidence and all applicable production gates are complete.

See [npm CLI release guide](docs/NPM-CLI.md) and [current release status](docs/STATUS.md).

## Documentation

- [Documentation index](docs/README.md)
- [Installation](docs/getting-started/system-installation.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Provider operations](docs/13-operations/provider-setup-and-execution.md)
- [Security](SECURITY.md)
- [Acceptable use policy](ACCEPTABLE-USE.md)
- [Privacy](PRIVACY.md)
- [Roadmap](docs/ROADMAP.md)
- [Contributing](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security reporting policy](SECURITY.md)

## License

Licensed under the [Apache License, Version 2.0](LICENSE). Copyright 2026 Mr. Joe. The license permits use, modification and redistribution subject to its terms and required notices; it does not grant rights to project trademarks or imply endorsement. See [NOTICE](NOTICE).
