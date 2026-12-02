# Development

See the [Developer Guide](developer-guide/README.md) for repository structure,
setup, API and database boundaries, Runtime details, and contribution
references.

Common checks:

```bash
pnpm prisma:validate
pnpm typecheck
pnpm web:typecheck
pnpm api:build
pnpm web:build
pnpm audit --prod --audit-level=high
```

Automated test suites were removed from the repository by explicit product-owner direction. Current CI is build/static/security validation only and does not provide regression, integration, or E2E coverage. Use a disposable database for manual migration and operational checks; never use production or valuable data. Keep credentials server-side, preserve tenant/project/session/workspace boundaries, and report only validation that was actually executed.
