# Execution Plan — Path to Production

Status: **PROPOSAL — requires owner approval before any track starts** (CLAUDE.md rules 2, 4, 17, 18).
Baseline: `main` @ `86a5509` (local checkout verified). Derived from the pre-release audit and cross-checked against `docs/STATUS.md` and the source tree.
Verdict unchanged: **PRE-RELEASE**. No completion percentage is given; file presence is not behavioural evidence, and the owner removed automated tests, so every track below carries documented regression risk.

## 0. Audit claims verified against the repository

| Claim | Result |
|---|---|
| 15 migrations on main | Confirmed (`0001`…`0015_workflow_run_leases`) |
| Open PRs #54, #52, #50, #42 | Confirmed open, non-draft (plus Dependabot #2–#7, #20) |
| Generic OpenAI-compatible adapter only | Confirmed: `providers/openai-compatible.adapter.ts`, `provider-adapter.registry.ts` |
| No Conversation/Message models | Confirmed in `docs/STATUS.md`; no matching model in `apps/api/prisma/schema.prisma` |
| Compose has no Runtime worker | Confirmed in `docs/STATUS.md` |
| `keyVersion` stored but single master key used | Confirmed: `secrets/encryption.ts` `decryptSecret` |
| CI red at `86a5509` | **Not verified here** (job logs not inspected); check before relying on it |
| PR #54 macOS packaging job failing | **Not verified here** |
| Zero test files | Confirmed; matches owner policy (rule 13) |

## 1. Decisions needed from the owner (blocking)

1. **D1 — Runtime topology (PR #54):** native-only, Docker-only, or both with shared application logic. Recommendation: both, PostgreSQL external in either mode. Needs an ADR (`docs/21-technology-decisions/`); do not merge #54 until decided and its migration/backup/restore path reviewed.
2. **D2 — Merge order of open PRs:** recommended #50 → #42 → #52 → #54 (security fix, then desktop, then quota, then topology change), each rebased on main with CI green.
3. **D3 — Provider adapter architecture:** approve one connector per protocol family (OpenAI Chat, OpenAI Responses, Anthropic Messages, Gemini, media) behind the existing unified gateway. Needs an ADR.
4. **D4 — Approval to activate any provider / download any model** (rule 18). Nothing in this plan does so by itself.

## 2. Tracks (ordered; each closes on acceptance criteria before the next starts)

Every track must deliver: spec in `docs/`, API/DB contracts, implementation, build/type/Prisma/audit/secret-scan results, security review, and `docs/STATUS.md` update.

### T1 — Repository & architecture stabilisation  *(critical)*
- Triage CI failure on main `86a5509`; fix or document.
- Resolve PRs per D1/D2; close or merge Dependabot PRs after build verification (note #7 is a Prisma major bump — treat as migration risk).
- Reconcile `docs/STATUS.md`, `docs/ROADMAP.md`, `README.md`, `docs/getting-started/*` with the chosen topology.
- Files: `compose.yaml`, `Dockerfile`, `scripts/`, `.github/workflows/*`, `docs/17-architecture/deployment-topology.md`.
- Acceptance: main CI green; one authoritative status doc; no doc contradicting the chosen topology.

### T2 — Provider ecosystem  *(critical)*
- Separate entities per audit §7 (Provider, Endpoint, Connector, Credential, Model, ModelOffer, Capability, PricingEvidence, FreeTierEvidence, QuotaPolicy, Health, Availability). Reuse existing `prisma-provider.repository.ts` and registries; add migrations `0016+`.
- Free classification enum: FREE_PERMANENT, FREE_LIMITED, TRIAL_CREDIT, PAID, SELF_HOSTED, UNKNOWN with evidence + `verifiedAt` + `expiresAt`; UNKNOWN/PAID/TRIAL_CREDIT blocked in `unified-gateway.service.ts`. Extend commit `86a5509` (per-offer eligibility).
- Adapter interface per protocol family in `providers/provider-adapter.registry.ts`; add Anthropic Messages, OpenAI Responses, Gemini adapters only after D3/D4. Verify pricing/licence per provider before enabling (rule 11).
- Acceptance: for each enabled provider — authenticated discovery, one real free inference, error/rate-limit mapping, evidence record. "Preset" never reported as "supported".

### T3 — Unified gateway & quota ledger  *(critical)*
- Land and review PR #52 (durable windows, atomic Postgres reservation, idempotent request IDs, credential fingerprint) before building on it.
- Wire reservation → provider call → settlement/release through `unified-gateway.service.ts`; handle ambiguous responses (provider may have executed), retry without double-count, never fall back to a paid model.
- Extend `ProviderUsage` with credential/user/agent IDs and a unique idempotency key.
- Streaming (SSE) with settlement on stream end/abort.
- Acceptance: concurrent-request over-reservation impossible (verified by a manual/scripted concurrency drill since automated tests are barred); usage reconciles to ledger.

### T4 — Security hardening  *(critical, parallel with T2/T3)*
- Versioned keyring in `secrets/encryption.ts` + `secret-vault.service.ts`: select key by stored `keyVersion`, add re-encrypt/rotation command and recovery doc. Must precede storing real provider keys at scale.
- Distributed rate limiting, egress allow-list, TLS/reverse-proxy guide, audit-log tamper evidence, tenant-isolation review of all routes, SBOM + provenance in `.github/workflows/`.
- Acceptance: rotation drill documented; external penetration test scheduled (not performed by this plan).

### T5 — Coding-agent client protocols
- `/v1/messages` (Claude Code) and `/v1/responses` (Codex) endpoints, streaming, tool-call/result translation, cancellation, scoped gateway tokens, model aliases, usage attribution. Spec already in `docs/integrations/CODING-AGENT-CLIENTS.md`.
- Other clients (OpenCode, Cline, Roo, Goose, …): verify each client's real protocol/version first; do not assert support from the list.
- Depends on T2 (adapters), T3 (quota), T4 (scoped tokens).

### T6 — Chat workspace
- New Prisma models Conversation/Message/Turn (+ revisions, project link), API module under `apps/api/src/modules/`, web UI in `apps/web/src/main.js`, search/export, usage/provider/model display, permission-scoped project sharing. Depends on T3 for streaming/attribution.

### T7 — Runtime & execution
- Standalone Runtime worker (registration, health, queue, limits, recovery) building on `services/ai-runtime` and `execution/runtime-management.service.ts`; add to the chosen topology (D1). Real isolation drills on Linux; document Windows/macOS parity gap rather than claim it.
- Tool registry/permissions/MCP bridge (`execution/tool-registry.service.ts`), currently rejecting tool-declaring agents by design.

### T8 — Autonomous workforce & project lifecycle
- Planner, durable outbox scheduler, retries, dead-letter, checkpointing, cancellation, approvals, agent memory, A2A/MCP — extending `workflows/*` and `agents/*`. Depends on T6, T7.

### T9 — Multimodal
- Image/audio/video provider families and routing; only after T2/T3 and per-provider free-tier evidence.

### T10 — Web console restructure
- Navigation per target IA (Dashboard, Chat, Projects, Agents, Model/Provider Hub, Gateways, Coding Clients, Local Models, Media, Workflows, Runtime, Usage, Security, Integrations, Settings), built incrementally as backends land. Do not ship empty screens presented as working.

### T11 — Release & distribution
- Verify `free-online-ai-platform` npm ownership, first publish + Trusted Publishing, clean-host install/upgrade/rollback drills, Windows signing, macOS notarisation, auto-update with rollback, backup/restore drill. Release-archive upgrades stay blocked until transactional migration is accepted.

## 3. Validation available (rule 13)

`pnpm typecheck`, `pnpm web:typecheck`, `pnpm api:build`, `pnpm web:build`, `pnpm runtime:typecheck`, `pnpm prisma:validate`, `pnpm audit`, secret scan and CodeQL in CI. No automated behavioural tests exist by owner decision; each track must substitute written manual acceptance procedures and record the regression risk. Recreating tests requires owner approval.

## 4. Known unknowns

- CI failure cause on `86a5509` and PR #54 macOS failure not inspected.
- The "100 trillion free tokens" objective has no supporting entitlement; keep as capacity target only.
- No live provider call, install drill or pen-test has been run by this review.
