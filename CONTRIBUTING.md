# Contributing

Thank you for helping improve Free AI Mr. Joe Platform. This repository is under active development and is not production-ready.

## Before contributing

- Read `AGENTS.md`, `CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/DEVELOPMENT.md`, and `docs/SECURITY.md`.
- Search existing issues and proposals before starting unrelated work.
- Use the relevant technical specification and acceptance criteria before implementation.
- Do not introduce secrets, private infrastructure details, or machine-specific paths.

## Development setup

Requirements:

- Node.js 22 or newer
- pnpm 9
- PostgreSQL for running the local application and database operations

Install dependencies and run local checks:

```bash
pnpm install --frozen-lockfile
pnpm prisma:validate
pnpm typecheck
pnpm web:typecheck
pnpm api:build
pnpm web:build
pnpm audit --prod --audit-level=high
```

The repository intentionally contains no automated test suite by product-owner direction. CI currently validates builds, type/static checks, security scans, dependency audit, installer syntax, and Compose configuration only. Use a disposable database for any manual migration or operational validation; never use production or valuable data.

## Pull requests

- Keep changes focused and reversible.
- Document behavior changes and their manual acceptance evidence.
- Do not claim checks or runtime scenarios that were not executed.
- Document security-sensitive behavior and known limitations.
- Use clear commit messages and include validation evidence in the pull request.

## Security

Do not report vulnerabilities in public issues. Follow `SECURITY.md`.
