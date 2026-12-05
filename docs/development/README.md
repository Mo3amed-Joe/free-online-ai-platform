# Development

```bash
pnpm install --frozen-lockfile
pnpm prisma:generate
pnpm api:build && pnpm web:build
```

| Command | What it does |
| --- | --- |
| `pnpm typecheck` | Type-checks the API |
| `pnpm web:typecheck` | Syntax-checks the web console files |
| `pnpm runtime:typecheck` | Type-checks the runtime service |
| `pnpm prisma:validate` | Validates the Prisma schema |
| `pnpm test` | Builds the API, then runs `apps/api/test/*.test.mjs` with `node --test` |
| `pnpm acceptance:ecosystem` | Optional DB-backed run (isolation, permissions, key leakage) |
| `pnpm acceptance:ecosystem-browser` | Optional Chromium run of the AI Ecosystem screen; needs `playwright` |

## Tests

`pnpm test` covers identity, permissions, secret redaction, cost eligibility, gateway policy, integration records and detection (with mock servers and fake executables), UI renderers (escaping, no secrets), an undefined-name check over the web sources, and brand-asset and documentation-link checks. These are mock-based and are never evidence that a real service works.

## Acceptance runs

Both need a dedicated, **empty** loopback PostgreSQL database whose name ends in `_acceptance`, passed as `ACCEPTANCE_DATABASE_URL`. Optionally `ACCEPTANCE_API_DATABASE_URL` selects a non-superuser role so row-level security is exercised. The scripts refuse anything else and reset the database on exit.

## Web console conventions

- Vanilla JS modules in `apps/web/src`; no build step beyond copying.
- Styles: `styles.css` (layout) then `brand.css` (tokens and shared components). See [Brand and design system](../branding/README.md).
- Render untrusted text only through `escapeHtml`. Never put keys in the DOM or storage.
- Do not show a state the API did not report.

- [Branch reconciliation](branch-reconciliation.md): how the audit branch and PR #54 overlap and conflict.

## PostgreSQL acceptance runs

`pnpm acceptance:rls` (row-level security as the runtime role) and `pnpm acceptance:quota` (concurrent reservation, crash, rollover) need a throw-away loopback database named `*_acceptance`, already migrated; see [migrations](migrations.md) for the exact setup. They are not part of `pnpm test`.
