# Production Gap Report — 2026-12-05

Source: live GitHub state (`origin/main` = `86a5509`, 11 open PRs) plus a local build/test run on branch `claude/comprehensive-platform-audit-810r4m`. Labels: VERIFIED, IMPLEMENTED-NOT-VERIFIED, NOT-DONE, BLOCKED-EXTERNAL.

## 1. Measured facts

| Item | Value | Basis |
|---|---|---|
| Prisma models / migrations | 47 / 15 | `schema.prisma`, `migrations/` |
| REST routes in `apps/api/src/main.ts` | ~34 under `/api/v1` (auth, admin, projects, agents, providers, models, runtime) | grep of route strings |
| Provider presets in the web app | **19** (OpenRouter, Groq, DeepSeek, Cerebras, Mistral, Fireworks, OpenAI, NVIDIA NIM, xAI, Google AI Studio, Cloudflare Workers AI, FreeLLMAPI, + local LiteLLM/Bifrost/OmniRoute/Ollama/LM Studio/vLLM/SGLang) | `provider-presets.js`; all have `freeTierStatus: UNKNOWN` |
| Catalog names you supplied | **180 unique entries** (after merging duplicates across lists) in 10 categories; earlier "~230" counted duplicates | `catalog.seed.ts`, measured |
| Preset coverage of that catalog | 19 of 180 (about 11%); the other 161 are now directory-only entries (P1) | computed |
| Upstream protocols implemented | OpenAI-compatible Chat/Structured/Embeddings only (`openai-compatible.adapter.ts`, 413 lines); **no streaming code** | grep |
| Client-facing endpoints `/v1/messages`, `/v1/responses` | **absent** | route grep |
| Chat/Conversation models | **absent** (no Conversation/Message in 47 models) | schema |
| Automated tests | 1 file, 5 tests (keyring), all pass | `pnpm test` |
| Local checks | typecheck, web typecheck, API/web/runtime build, prisma validate (with DATABASE_URL), `pnpm audit --prod`: PASS | BASELINE.md |
| Main CI | red solely because the macOS job was cancelled for runner capacity | job annotation |
| PR #54 CI | CI and Desktop installers both failing | Actions API |

## 2. Done (existing on main)

Owner bootstrap, sessions/CSRF, roles/permissions, audit log, tenant/project scope; encrypted credential storage; provider registry/health/usage records; model registry and evaluation, route preview and free-only policy incl. per-offer eligibility; agent registry/versions/evaluation; workflow runs with DB leases and approvals; Linux Runtime pairing, workspaces, jobs, logs with Bubblewrap; web console; npm CLI source; Electron shell and build targets; Docker Compose stack; CodeQL/audit/secret-scan CI.

Done this session (branch only, not on main): versioned encryption keyring + 5 tests; `pnpm test` and CI test step; root `typecheck` fix; baseline/tracker/decision docs; this report.

## 3. Not done — required for integrated production

### A. Provider ecosystem (critical)
1. Directory model: entities Provider, Category, Endpoint, Connector, Model, ModelOffer, Pricing/FreeTier evidence, QuotaPolicy, Terms, Compatibility, with search/filter UI. Currently only presets exist.
2. (DONE in P1 for the 180 unique entries, IMPLEMENTED-NOT-VERIFIED over HTTP) Import the catalog entries as DIRECTORY ONLY with source and verification date; mark uncertain names (NaraRouter, NavyAI, Agnes AI, Routeway, BazaarLink, AINative Studio, DevPass, Kaeso, etc.) UNVERIFIED rather than inventing URLs.
3. Free-tier evidence per offer from official pages with expiry; your own warning applies (GitHub Models, Together AI, Mistral free status changed) — no offer is FREE until verified.
4. Native adapters: Anthropic Messages, OpenAI Responses, Gemini, Cohere, Bedrock/Vertex/Azure auth schemes; media adapters (image/video/audio); local protocols beyond OpenAI-compatible.
5. Per-provider contract tests; opt-in live smoke tests. BLOCKED-EXTERNAL: needs your API keys.

### B. Gateway, quota, usage (critical)
6. Atomic quota ledger: PR #52 exists but is conflicted with main and its build job fails; must be rebased/fixed, reviewed, wired into `unified-gateway.service.ts`.
7. Streaming (SSE), cancellation, settlement on abort, idempotency key on usage rows, user/agent/credential attribution, circuit breaker, safe failover, reconciliation.

### C. Coding-agent clients
8. `/v1/messages` (Claude Code) and `/v1/responses` (Codex), scoped revocable gateway tokens, tool-call round trips, compatibility record per client (17 clients). Some clients (e.g. Cursor) may have no supported custom-gateway path; those must be marked UNSUPPORTED.

### D. Product features
9. Durable chat (Conversation/Message/Revision/Attachment), search/export, streaming UI.
10. Autonomous workforce: planner/DAG, durable outbox scheduler, dead-letter, checkpoints, cancellation, memory, MCP/A2A, tool grants (tool-declaring agents are currently rejected by design).
11. Project lifecycle intake→delivery.
12. Multimodal jobs and artifacts.
13. Web console restructure to the 16 target screens; no dead controls.

### E. Security and operations
14. Keyring rotation command for existing rows, rotation drill, recovery runbook (keyring itself is done).
15. SSRF/egress allow-list, distributed rate limit, audit tamper evidence, IDOR/tenant-isolation test suite, SBOM + provenance, independent penetration test (BLOCKED-EXTERNAL).
16. Standalone Runtime worker in deployment topology, cross-OS execution stance (Linux-only today), metrics/alerts, backup/restore drill, HA statement, TLS/reverse proxy guide.

### F. Release
17. Decide topology (PR #54 vs Docker) via ADR; resolve PRs #42/#50/#52/#54 and Dependabot (#7 Prisma 6→7 is a major migration risk).
18. npm name ownership, first publish, Trusted Publishing; Windows signing; macOS notarization; auto-update/rollback — all BLOCKED-EXTERNAL (owner credentials/approval).
19. Clean-host install/upgrade/restore evidence on each claimed OS.

## 4. Open PR status

| PR | State | Action needed |
|---|---|---|
| #50 | clean, all checks green | owner merge (my merge attempt was denied by the permission classifier) |
| #42 | conflicted | rebase or close as superseded |
| #52 | conflicted, build failing | rebase, fix, review |
| #54 | CI and installers failing; major topology change | ADR first |
| #2–#6 | CI action bumps | review each, merge after green |
| #7 | Prisma major bump | needs migration review |
| #20 | dev-deps bump | build then merge |

## 5. Readiness verdict

PRE-RELEASE. No completion percentage is stated because behavioural verification exists only for the keyring slice. Estimated proportion of the supplied provider/client catalog represented in code today is about 11% (presets only), and none of it is verified against a live provider.
