# Contributing

- Read the README and the relevant source first. Keep changes small and in scope.
- Free-first rules are non-negotiable: no paid or unknown-cost model on the free route, no silent paid fallback, no provider traffic outside the gateway.
- Never commit secrets. Use obvious placeholders.
- Do not claim integrations, tests or capabilities that were not run. Say what was verified and how.
- Add focused tests for security, permission and secret-leak behaviour when you add a slice, and run `pnpm test`, `pnpm typecheck` and `pnpm web:typecheck`.
- Use the issue and pull-request templates in `.github/`. Security reports go through [SECURITY.md](../../SECURITY.md).

Licence: Apache-2.0 ([LICENSE](../../LICENSE), [NOTICE](../../NOTICE)).
