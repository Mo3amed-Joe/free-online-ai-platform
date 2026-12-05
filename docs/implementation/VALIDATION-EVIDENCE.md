# Validation Evidence

Entries are append-only. See `BASELINE.md` for the 2026-12-05 pre-change run.

## 2026-12-05 — T5 first slice: versioned secret keyring
- Change: `apps/api/src/modules/secrets/encryption.ts` now loads a keyring (`SECRETS_KEYRING`, `SECRETS_ACTIVE_KEY_VERSION`), selects the decryption key by the stored `keyVersion`, fails closed with `SECRET_KEY_VERSION_UNAVAILABLE`; legacy `SECRETS_MASTER_KEY` remains valid (backward compatible).
- Added: `apps/api/test/encryption-keyring.test.mjs` (node:test, 5 tests: legacy round-trip, rotation, removed key, wrong key, misconfiguration), `pnpm test`, CI step `Run automated tests`, root `typecheck` now builds `@free-ai/shared` first.
- Run locally: `pnpm typecheck` PASS; `pnpm test` 5/5 PASS (Node 22.23.5).
- NOT done: re-encryption/rotation command for existing DB rows, rotation drill on disposable DB, key-recovery runbook. T5 stays IN PROGRESS.
