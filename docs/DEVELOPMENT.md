# Development

Free AI Mr. Joe Platform is a Node.js/TypeScript workspace with a web client, API, shared packages, and a separate Linux Runtime service. The project is PRE-RELEASE; consult [current status](STATUS.md) before treating any feature or deployment path as complete.

## Development setup

Use the [installation guide](getting-started/installation.md) for the local Docker Compose environment. For source development, install Node.js 22+ and pnpm 9.12.0, then configure the environment variables and PostgreSQL access required by the API. Application scripts do not automatically load `.env`.

## Available validation commands

The repository owner has directed that automated test suites and test files be removed from the current source tree. The following commands perform schema, type/static, and build validation; they are not substitutes for unit, integration, browser, or runtime acceptance tests.

```bash
pnpm prisma:validate
pnpm typecheck
pnpm web:typecheck
pnpm runtime:typecheck
pnpm api:build
pnpm runtime:build
pnpm web:build
```

Report only commands actually executed. A successful build does not prove provider inference, tenant isolation, Runtime behavior, installer correctness, or production security.

## Documentation

Start with the [developer guide](developer-guide/README.md), [architecture](ARCHITECTURE.md), [API contracts](09-api-contracts/api-contracts.md), and [current release status](STATUS.md). The running API publishes its current OpenAPI document at `/api/v1/openapi.json`.

Keep provider credentials server-side, preserve tenant/project/session and workspace boundaries, validate remote provider URLs, and never represent unknown provider pricing as free.
