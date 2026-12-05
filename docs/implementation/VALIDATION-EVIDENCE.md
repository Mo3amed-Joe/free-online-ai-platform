# Validation Evidence

Entries are append-only. See `BASELINE.md` for the 2026-12-05 pre-change run.

## 2026-12-05 — T5 first slice: versioned secret keyring
- Change: `apps/api/src/modules/secrets/encryption.ts` now loads a keyring (`SECRETS_KEYRING`, `SECRETS_ACTIVE_KEY_VERSION`), selects the decryption key by the stored `keyVersion`, fails closed with `SECRET_KEY_VERSION_UNAVAILABLE`; legacy `SECRETS_MASTER_KEY` remains valid (backward compatible).
- Added: `apps/api/test/encryption-keyring.test.mjs` (node:test, 5 tests: legacy round-trip, rotation, removed key, wrong key, misconfiguration), `pnpm test`, CI step `Run automated tests`, root `typecheck` now builds `@free-ai/shared` first.
- Run locally: `pnpm typecheck` PASS; `pnpm test` 5/5 PASS (Node 22.23.5).
- NOT done: re-encryption/rotation command for existing DB rows, rotation drill on disposable DB, key-recovery runbook. T5 stays IN PROGRESS.

## 2026-12-05 — P1: provider directory
- Added `apps/api/src/modules/catalog/*` (types, seed, service), route `GET /api/v1/catalog/providers` (+ `/{id}`), OpenAPI entry, `apps/api/test/catalog.test.mjs`.
- Run: `pnpm typecheck` PASS; `pnpm test` 11/11 PASS (5 keyring + 6 catalog).
- Result facts: 180 unique entries; 10 categories (self-hosted gateway 42, aggregator 32, inference 25, direct 24, media 20, coding client 17, cloud 13, local 11, API-management 7, MCP/A2A 3); 19 PRESET_AVAILABLE; 12 flagged needs-identity-research.
- All entries are identityStatus UNVERIFIED and freeTierStatus UNKNOWN. `listedSite` is copied from the owner list only; nothing was researched or invented.
- NOT verified: the HTTP route was type-checked but not exercised against a running API + PostgreSQL in this session; the service logic is covered by tests.
- Correction: earlier "~230 entries / ~8% preset coverage" was wrong (counted duplicates); real figures are 180 and ~11%.
