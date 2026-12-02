# Developer guide

Free AI Mr. Joe Platform is a Node.js/TypeScript modular monolith with a
static web client, API, shared packages, PostgreSQL persistence, and a
separate Linux Runtime service. The project is PRE-RELEASE; see
[current release status](../STATUS.md) before relying on a feature or
deployment path.

## Development setup

Use the [installation guide](../getting-started/installation.md) for the
local Docker Compose environment. Source development requires Node.js 22+,
pnpm 9.12.0, and the environment variables and PostgreSQL access required
by the API. Application scripts do not automatically load `.env`.

## Available validation commands

The product owner has directed that automated test suites, fixtures,
test runners, and test files be removed from the current repository tree.
The following commands are schema, type/static, and build validation only;
they do not provide regression, integration, browser, or Runtime acceptance
coverage.

```bash
pnpm prisma:validate
pnpm typecheck
pnpm web:typecheck
pnpm runtime:typecheck
pnpm api:build
pnpm runtime:build
pnpm web:build
```

Report only commands actually executed. A successful build does not prove
provider inference, tenant isolation, Runtime behavior, installer correctness,
or production security.

## Repository structure

| Path | Responsibility |
| --- | --- |
| `apps/api/` | Node.js HTTP API, route composition, authorization, provider gateway, Prisma schema and migrations. |
| `apps/web/` | Static browser client and Node.js web server. |
| `services/ai-runtime/` | Outbound paired Runtime, workspace handlers, and Linux process sandbox. |
| `packages/` | Shared contracts, configuration, and TypeScript packages. |
| `docs/` | User, developer, architecture, operations, security, and product documentation. |

See [Architecture](../ARCHITECTURE.md), [module boundaries](../17-architecture/module-boundaries.md),
and [deployment topology](../17-architecture/deployment-topology.md).

## API and database

`apps/api/src/main.ts` composes the HTTP API and exposes the live OpenAPI
document at `/api/v1/openapi.json` when the service is running. Prefer that
schema over older API proposals.

Prisma models and migrations are under `apps/api/prisma/`. Preserve
tenant-scoped transactions and row-level security. The application database
role must not be a superuser or have `BYPASSRLS`. Review the
[authorization model](../20-security/authorization-model.md),
[project isolation](../18-data-design/project-isolation.md), and
[backup/restore migration guide](../13-operations/installation-backup-restore.md)
before changing data behavior.

## Web client

The web application is a static JavaScript client served by
`apps/web/server.mjs`; `apps/web/src/main.js` renders the workspace.
Run `pnpm web:dev` for local development and `pnpm web:build` to build the
production bundle. The client does not fabricate live records when the API
is disconnected.

## Providers and integrations

Provider connections are routed through the API. The current adapters are
`OPENAI_COMPATIBLE` for remote HTTPS endpoints and
`LOCAL_OPENAI_COMPATIBLE` for approved local endpoints. These are protocol
adapters, not dedicated native integrations for every provider brand.
Connection checks perform health/catalog discovery, not live inference.
Streaming and provider-specific dialects are not supported by the current
adapter.

When adding an adapter, preserve the registry, schema, credential handling,
policy checks, and tenant scope. Validate remote URL boundaries, keep
credentials server-side, and never mark pricing or privacy as verified
without evidence. See the [provider operations guide](../13-operations/provider-setup-and-execution.md)
and [gateway specification](../03-specifications/layer-05-provider-gateway/README.md).

## Agents and workflows

The agent API manages tenant-scoped definitions, versions, evaluations,
selection, and project-isolated memory. Definitions are not equivalent to
a complete autonomous agent runtime. Workflow validation currently connects
approval, condition, and wait steps; other declared step types are rejected
until their executors exist. See the
[agent specification](../03-specifications/layer-03-agent-ecosystem/README.md),
[workflow specification](../03-specifications/layer-07-workflow-orchestration/README.md),
and [current status](../STATUS.md).

## Runtime and sandbox

The Runtime is a separate outbound service and must not run as root.
Sandboxed process execution is Linux-only and uses fail-closed Bubblewrap
and `prlimit` boundaries. Workspace paths and command allowlists are local
Runtime configuration, not API-provided host paths. See the
[Runtime guide](../../services/ai-runtime/README.md) and
[security architecture](../SECURITY.md).

## Debugging and contribution

- Check `/api/v1/health` for API/database health.
- Check `/api/v1/openapi.json` for the live API schema.
- Keep secrets out of logs, command arguments, screenshots, and diagnostics.
- Preserve tenant, project, provider, and Runtime authorization boundaries.
- Use a disposable database for migration and destructive development operations.
- Report only validation that was actually performed.

Read [CONTRIBUTING.md](../../CONTRIBUTING.md) and
[engineering standards](../16-standards/engineering-standards.md) before
opening a change.
