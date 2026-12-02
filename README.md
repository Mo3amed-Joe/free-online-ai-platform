<p align="center">
  <img src="docs/assets/brand/repository-banner.png" alt="Free AI Platform brand banner" width="100%">
</p>

<h1 align="center"><img src="docs/assets/brand/free-ai-logo.svg" alt="Free AI Platform" width="520"></h1>

<p align="center">
  An open-source, self-hosted control plane for AI projects, provider routing, and restricted task execution.
</p>

<p align="center">
  <a href="https://github.com/online-life/free-ai-platform/actions/workflows/ci.yml">
    <img src="https://github.com/online-life/free-ai-platform/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI workflow status">
  </a>
  <a href="https://github.com/online-life/free-ai-platform/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/License-Apache--2.0-blue.svg" alt="Apache License 2.0">
  </a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22 or newer">
</p>

> **Release status: PRE-RELEASE. No stable release is published.** The repository includes a Docker Compose local-evaluation stack and CI-tested build, security, database, Runtime, and container checks. Live-provider inference, complete authenticated browser acceptance, cross-platform Runtime parity, and an internet-facing production deployment are not yet certified. See [current status](docs/STATUS.md).

**Explore:** [Capabilities](#capabilities) · [Architecture](#architecture) · [Providers](#providers-and-models) · [Installation](#installation) · [Product expansion](docs/PRODUCT-EXPANSION-SPEC.md) · [Documentation](docs/README.md)

## Overview

Free AI Platform is a self-hostable application for managing AI projects,
provider and model records, project-scoped requests, and controlled Runtime
jobs through a central API. It combines a Node.js/TypeScript API, a web
console, PostgreSQL persistence, and a separately bounded Runtime service.

## Capabilities

| Status | Capability |
| --- | --- |
| Implemented | First-owner bootstrap, server-side browser sessions, tenant/project APIs, and permission-checked project access. |
| Implemented | Provider/model administration and routing through generic remote OpenAI-compatible and explicitly local connectors. |
| Implemented | Paired Runtime management and dispatch of approved work into restricted Linux execution boundaries. |
| Partially verified | Project requests are tested with a mock provider; real external inference and the complete authenticated browser journey are not yet evidenced. |
| Incomplete | End-to-end agent orchestration, workflow execution, and production service lifecycle. |

These labels describe code and test coverage, not a production-readiness guarantee.

## Architecture

The API is the control plane for identity, authorization, project policy,
provider routing, and Runtime coordination. PostgreSQL stores application
state. Paired Runtime services execute approved work within restricted
boundaries.

<p align="center">
  <img src="docs/assets/diagrams/system-overview.png" alt="System overview of the Free AI Platform control plane, provider gateway, Runtime and PostgreSQL" width="100%">
</p>

## Providers and models

The current adapter registry supports:
- OPENAI_COMPATIBLE for remote HTTPS endpoints.
- LOCAL_OPENAI_COMPATIBLE for loopback endpoints or the explicitly allowlisted Docker host gateway used by local model servers.

These are protocol-compatible connectors, not dedicated integrations for
every provider brand. The remote adapter currently supports compatible chat
completions, embeddings, and model discovery. Streaming, image/audio
inference, and provider-specific API dialects are not supported by this
adapter.

The project request flow enforces enabled/available model state, privacy
approval, and the free/self-hosted billing policy. Unknown pricing is not
treated as free. Provider health or model discovery does not prove that
inference works or that a model is free. See
[provider setup and project requests](docs/13-operations/provider-setup-and-execution.md).

The provider form includes cloud connection presets and local-host presets for
Ollama and LM Studio. The local presets use host.docker.internal to reach the
host from Docker. The local model server must listen on an interface reachable
from Docker, and the host firewall must restrict access to the Docker
network; never expose model ports to the public internet.

## Agents and workflows

Agent definitions and workflow-related components exist, but complete
end-to-end agent orchestration is not wired into the current project request
flow. The platform does not claim a complete autonomous agent system.

## Installation

Free AI Platform is currently installed as a self-hosted application in a managed
system directory. The existing system installer and `free-ai` CLI are available;
the npm distribution package and native desktop applications are planned and
not yet published. Do not run `npm install -g @online-life/free-ai-platform`
until a versioned npm release is announced. Docker Compose currently runs the
API, web console, and PostgreSQL with ports bound to loopback for local evaluation.

### Linux and macOS

Requirements: Docker Engine/Desktop with Compose v2, Git, and OpenSSL.

User installation (no sudo):

```bash
curl -fsSL https://raw.githubusercontent.com/online-life/free-ai-platform/main/scripts/install.sh | bash
```

The app is placed in `~/.local/share/free-ai-platform` and the command in
`~/.local/bin/free-ai`. If needed, add `export PATH="$HOME/.local/bin:$PATH"`
to your shell profile.

For a shared Linux installation under `/opt`:

```bash
curl -fsSL https://raw.githubusercontent.com/online-life/free-ai-platform/main/scripts/install.sh | sudo bash -s -- --system
```

### Windows 10/11

Requirements: Docker Desktop using WSL 2/Linux containers, Git for Windows,
and PowerShell 7+.

```powershell
irm https://raw.githubusercontent.com/online-life/free-ai-platform/main/scripts/install.ps1 | iex
```

The application is placed under `%LOCALAPPDATA%\Programs\FreeAIPlatform`.
The installer adds the `free-ai` command to the current user's PATH; open a
new PowerShell window after installation.

### First run and operations

The installer generates a private `.env` containing random database
credentials, a one-time owner bootstrap token, and a 32-byte provider-secret
encryption key. It builds and starts the containers, then waits for health
checks. Open http://127.0.0.1:4173, complete owner setup, save the generated
credentials, sign in, and change the temporary password.

Read the [system installation guide](docs/getting-started/system-installation.md)
for first-run token handling and the full `free-ai` command reference.
The separate restricted Runtime worker remains Linux-only and is not started
by this Compose setup. This is a pre-release local-evaluation installation,
not a certified internet-facing production deployment.

## Platform command line

After installation, use `free-ai help` to see the management commands.
Common operations:

```bash
free-ai status
free-ai logs
free-ai restart
free-ai backup
free-ai stop
```

The same command set is available in Windows PowerShell. `free-ai stop`
preserves PostgreSQL data.

## First use

1. Complete the one-time owner bootstrap and change the temporary password.
2. Open **Providers**, add a compatible HTTPS endpoint, and enter its API key
   through the authenticated console.
3. Test the connection and inspect model pricing, privacy terms, and supported
   capabilities.
4. Enable only models whose billing and privacy metadata are verified.
5. Create a project and send a small, non-sensitive test request.

A real external inference test has not yet been certified on a clean
installation. Provider setup is not proof of successful inference.

## Product distribution roadmap

The product direction includes three distribution channels: managed system installation, a publishable npm CLI/TypeScript SDK, and native desktop applications for Windows, macOS, and Linux. The npm and desktop deliverables are not yet implemented or released. See the [Product Expansion Specification](docs/PRODUCT-EXPANSION-SPEC.md) and [Roadmap](docs/ROADMAP.md) for the contracts, provider ecosystem, quota model, and acceptance gates.

## Technology stack

| Area | Technologies |
| --- | --- |
| API and Runtime | Node.js 22+, TypeScript |
| Web | Static web client served by Node.js |
| Persistence | PostgreSQL, Prisma |
| Contracts | TypeScript, Zod |
| Workspace | pnpm 9.12.0 |
| Verification | Vitest, Node.js test runner, PostgreSQL-backed E2E, Docker Compose and Linux sandbox acceptance |

## Operations and security

- Keep .env private and never commit it.
- Back up PostgreSQL and the exact SECRETS_MASTER_KEY before upgrades.
- Do not expose the loopback-only Compose ports directly to the internet.
- Configure TLS, reverse proxy, firewall, external secret management,
  monitoring, scheduled backups, and recovery before any public deployment.
- Review [security guidance](docs/SECURITY.md) and [backup/restore](docs/13-operations/installation-backup-restore.md).

## Documentation

Start at the [documentation index](docs/README.md) for
[Getting Started](docs/getting-started/installation.md),
[User Guide](docs/user-guide/README.md),
[Developer Guide](docs/developer-guide/README.md),
[Architecture](docs/ARCHITECTURE.md),
[Provider operations](docs/13-operations/provider-setup-and-execution.md),
[Security](SECURITY.md), and [Roadmap](docs/ROADMAP.md).

## Release criteria

A stable production release requires successful real-provider inference,
authenticated browser acceptance, deployment-specific TLS/network/security
configuration, tested backup/restore and upgrades, supported-OS certification,
an SBOM, signed provenance, and a reviewed release record. Until then this
repository is a pre-release project and its Compose setup is for local
evaluation only.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
