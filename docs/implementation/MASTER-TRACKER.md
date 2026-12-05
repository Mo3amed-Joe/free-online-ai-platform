# Master Tracker

Statuses: NOT STARTED, IN PROGRESS, BLOCKED, IMPLEMENTED, VERIFIED, RELEASE BLOCKER. IMPLEMENTED ≠ VERIFIED.
Updated: 2026-12-05. See PRODUCTION-GAP-REPORT.md.

| ID | Workstream | Status | Evidence / blocker |
|---|---|---|---|
| T0 | Baseline | VERIFIED | `BASELINE.md` |
| T1 | Repo stabilization, PR triage, ADRs | IN PROGRESS | Root typecheck fixed; CI no-test gate replaced by `pnpm test`; CLAUDE.md rule 13 amendment pending; PR merges BLOCKED (merge denied by permission classifier, owner action); PR 52 CI red; PR 54 needs ADR |
| T2 | Provider catalog / model intelligence | IN PROGRESS | P1 IMPLEMENTED: 180-entry directory seed, `CatalogService`, `GET /api/v1/catalog/providers[/{id}]`, 6 tests pass. NOT done: DB persistence, evidence tables, official verification, UI, refresh job |
| T3 | Provider adapters | NOT STARTED | Live smoke tests need owner-provided credentials |
| T4 | Gateway + atomic quota ledger | NOT STARTED | Depends on triage of PR #52 |
| T5 | Vault keyring, IAM, security | IN PROGRESS | Keyring + 5 tests IMPLEMENTED (VALIDATION-EVIDENCE); rotation command, SSRF, IAM review pending |
| T6 | Durable chat | NOT STARTED | |
| T7 | Coding-client gateway | NOT STARTED | |
| T8 | Runtime / tools / MCP | NOT STARTED | |
| T9 | Agent workforce / lifecycle | NOT STARTED | |
| T10 | Multimodal | NOT STARTED | |
| T11 | Web console | NOT STARTED | |
| T12 | CLI / desktop / install | NOT STARTED | Signing needs owner credentials |
| T13 | Operations | NOT STARTED | |
| T14 | Release engineering | NOT STARTED | Publishing owner-gated |
