# Architecture

Free Online AI Platform is a self-hosted AI project control plane implemented as a modular monolith with a separately bounded execution Runtime. The desktop application is an Electron shell around the existing local web console and service lifecycle; it is not a second backend.

## Repository components

- `apps/api`: Node.js/TypeScript HTTP API, authentication, authorization, tenant and project policy, provider/model routing, agent/workflow services, audit events, and Runtime coordination.
- `apps/web`: browser-based public site and authenticated web console, served by a small Node.js server.
- `apps/desktop`: Electron desktop shell, onboarding, narrow preload IPC bridge, and Windows/macOS/Linux packaging configuration. The shell installs and invokes the `free-ai` CLI and opens the local web console; it does not bundle Docker, PostgreSQL or the execution Runtime.
- `packages/contracts`: shared API and domain contracts.
- `packages/shared`: shared identifiers, errors, security helpers, and validation.
- `packages/config`: environment configuration.
- `packages/cli`: publishable npm bootstrap and management CLI. It is source-implemented but not published; see [npm CLI distribution](NPM-CLI.md).
- `services/ai-runtime`: paired Runtime client, workspace operations, and Linux process sandbox.
- `docker` and root deployment files: PostgreSQL initialization, Docker image, and local-evaluation Compose topology.
- `scripts`: installation, host management, backup/restore, release packaging, and static validation utilities.
- `docs`: product specifications, architecture decisions, security/operations guidance, integration contracts, and release evidence.

## Runtime boundaries

The API is the control plane and owns tenant identity, authorization, project policy, provider credentials, model eligibility, agent/workflow policy, audit records, and job dispatch.

The paired Runtime is a separate execution boundary. It receives explicitly approved jobs and performs only operations allowed by its registered capabilities and execution policy. The current sandbox implementation relies on Linux facilities; do not treat Windows/macOS desktop packaging as proof of native sandbox parity.

Provider traffic is routed through the provider gateway. Provider credentials are stored server-side using the platform secret-encryption service. Browser code, desktop renderer code and project workspaces must not receive provider secrets.

## External tools and skills

External skills, MCP servers, CLI tools, desktop connectors, research connectors, and external agent clients use the governed integration architecture in [External Tools, Skills, and Agent Integrations](architecture/EXTERNAL-TOOLS-SKILLS-INTEGRATION.md). This architecture reuses the existing Agent, Workflow, Provider Gateway, permission, audit, Secret Vault, and Runtime boundaries. It does not introduce a second agent registry or orchestration engine.

External tool execution remains blocked until server-enforced delegated grants, the isolated Runtime tool bridge, approval propagation, and the associated acceptance evidence are complete. A catalog entry or installed package is not a verified integration.

## Desktop boundaries

The Electron main process invokes a narrow CLI lifecycle interface through preload IPC. The renderer has context isolation, sandboxing and Node integration disabled. The desktop app is a local control surface for the same web application and Compose stack, not an independently hosted service.

Current packaging targets are Windows x64 NSIS, macOS universal DMG/ZIP, and Linux x64 AppImage/DEB/RPM. CI build success does not certify clean-machine installation, signing/notarization, OS credential storage, auto-update or rollback. The npm CLI package is not yet published, so first-run desktop bootstrap is not yet available to end users.

## Persistence

PostgreSQL is accessed through Prisma. Schema changes are represented by ordered migrations under `apps/api/prisma/migrations`. Database role requirements, tenant isolation, backup, and restore procedures are documented in [installation, backup, and restore](13-operations/installation-backup-restore.md).

## Verification and repository policy

The current repository intentionally contains no tracked automated test suite or test fixtures, following the product owner's explicit repository policy. CI currently performs build, type/static syntax, dependency, source-secret, documentation-link, npm package dry-run, installer syntax, Prisma, Compose configuration and desktop packaging checks. These checks do not replace regression, integration, browser, provider-inference, backup/restore or sandbox acceptance testing.

Historical test reports from earlier commits are historical evidence only and must not be presented as coverage of the current tree.

## Current implementation status

See [current release status](STATUS.md), [the production closure audit](reports/PRODUCTION-CLOSURE-AUDIT-2026-12-02.md), [the product expansion specification](PRODUCT-EXPANSION-SPEC.md), and [the desktop guide](../apps/desktop/README.md) for implemented capabilities, planned work and release blockers.
