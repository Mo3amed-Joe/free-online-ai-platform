# Architecture

Free AI Mr. Joe Platform is a self-hosted AI project control plane implemented as a modular monolith with a separately bounded execution Runtime.

## Repository components

- `apps/api`: Node.js/TypeScript HTTP API, authentication, authorization, tenant and project policy, provider/model routing, agent/workflow services, audit events, and Runtime coordination.
- `apps/web`: browser-based public site and authenticated web console, served by a small Node.js server.
- `packages/contracts`: shared API and domain contracts.
- `packages/shared`: shared identifiers, errors, security helpers, and validation.
- `packages/config`: environment configuration.
- `packages/cli`: publishable npm bootstrap and management CLI. The package is source-complete for its current limited role but is not published; see [npm CLI distribution](NPM-CLI.md).
- `services/ai-runtime`: paired Runtime client, workspace operations, and Linux process sandbox.
- `docker` and root deployment files: PostgreSQL initialization, Docker image, and local-evaluation Compose topology.
- `scripts`: installation, host management, backup/restore, release packaging, and static validation utilities.
- `docs`: product specifications, architecture decisions, security/operations guidance, integration contracts, and release evidence.

There is currently no native desktop application project in the repository. Windows/macOS/Linux application installation paths must not be confused with native Runtime support: the execution sandbox is Linux-only today.

## Runtime boundaries

The API is the control plane and owns tenant identity, authorization, project policy, provider credentials, model eligibility, agent/workflow policy, audit records, and job dispatch.

The paired Runtime is a separate execution boundary. It receives explicitly approved jobs and performs only operations allowed by its registered capabilities and execution policy. The current sandbox implementation relies on Linux facilities; do not treat a Windows or macOS client installer as proof of native sandbox parity.

Provider traffic is routed through the provider gateway. Provider credentials are stored server-side using the platform secret-encryption service. Browser code and project workspaces must not receive provider secrets.

## Persistence

PostgreSQL is accessed through Prisma. Schema changes are represented by ordered migrations under `apps/api/prisma/migrations`. Database role requirements, tenant isolation, backup, and restore procedures are documented in [installation, backup, and restore](13-operations/installation-backup-restore.md).

## Verification and repository policy

The current repository intentionally contains no tracked automated test suite or test fixtures, following the product owner's explicit repository policy. CI currently performs build, type/static syntax, dependency, source-secret, documentation-link, npm package dry-run, installer syntax, Prisma, and Compose configuration checks. These checks do not replace regression, integration, browser, provider-inference, or sandbox acceptance testing.

Historical test reports from earlier commits are historical evidence only and must not be presented as coverage of the current tree.

## Current implementation status

See [current release status](STATUS.md), [the production closure audit](reports/PRODUCTION-CLOSURE-AUDIT-2026-12-02.md), and [the product expansion specification](PRODUCT-EXPANSION-SPEC.md) for implemented capabilities, planned work, and release blockers.
