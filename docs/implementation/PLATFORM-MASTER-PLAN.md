# Platform Master Plan — free-first, all providers, agents, desktop + terminal

Date: 2026-12-05. Companion to `PRODUCTION-GAP-REPORT.md`. Statements below marked FACT come from the repository; everything else is a plan.

## 1. Honest framing of the goals

| Goal | Reality |
|---|---|
| Use all providers for free | Achievable per provider only where a verified free entitlement exists. Free tiers are small, per-account, and change (e.g. GitHub Models, Together, Mistral free status changed). Each offer must carry evidence + expiry. |
| "Unlimited" / over 100 billion tokens | Not an entitlement anyone grants. It is an aggregate capacity target built from many free quotas plus local inference. It must be reported as measured capacity, never promised. Rotating accounts or evading quotas is prohibited by the brief (§2.9) and by provider terms. |
| Paid models as a separate section | Approved by owner (D-004). Built as an isolated mode, never a fallback. |
| Agents that finish large projects and repair abandoned ones | Foundations exist (agents, workflows, runtime). The lifecycle is not built (see T9). |
| Desktop app (chat) + terminal on Windows/macOS/Linux | Electron shell and CLI exist; chat does not; execution Runtime is Linux-only (FACT). |

## 2. Target architecture (reuses existing modular monolith; no new microservices)

1. **Catalog layer (data):** Provider, Category, Endpoint, Connector, Model, ModelOffer, FreeTierEvidence, PricingEvidence, QuotaPolicy, Terms/Retention, Compatibility. ~230 supplied names loaded as DIRECTORY_ONLY seeds with source URL and `verifiedAt`; names you flagged uncertain stay UNVERIFIED.
2. **Connector layer:** one adapter per protocol family behind `ProviderAdapterRegistry` — OpenAI Chat, OpenAI Responses, Anthropic Messages, Gemini, Cohere, Bedrock/Vertex/Azure auth, media (image/video/audio), local servers. States: CATALOG_ONLY → CONFIGURABLE → DISCOVERY_VERIFIED → INFERENCE_VERIFIED → STREAMING_VERIFIED → PRODUCTION_SUPPORTED.
3. **Gateway + ledger:** `UnifiedGatewayService` with atomic reservation/settlement, idempotency, streaming, circuit breaker. Two billing planes: **FREE** (default, strict) and **PAID** (opt-in).
4. **Paid section:** separate tenant setting, per-user budget ceiling, explicit per-request/route confirmation policy, own agents ("billing-aware coordinators"), separate ledger and reports. Never reached by free-first routing.
5. **Client gateways:** `/v1/messages` (Claude Code), `/v1/responses` (Codex), scoped revocable tokens, real upstream model always displayed.
6. **Agents:** coordinator, planner, specialists, reviewer; tool grants and approvals server-side; Runtime workers (Linux sandbox; remote Linux worker for Windows/macOS hosts).
7. **Repair/rescue workflow for abandoned projects:** import repo into isolated workspace → inventory (stack, build, deps, tests, security) → baseline build report → prioritized repair plan → agents fix in branches → validate → human approval → deliver patch/PR. Never touches the original without approval.
8. **Surfaces:** web console, Electron desktop with chat, and `free-ai` terminal with an interactive chat mode over the same API.

## 3. Phases (each ends with acceptance evidence; none claims completion early)

| Phase | Content | Depends on | External need |
|---|---|---|---|
| P0 | Cleanup, baseline, CI fix, PR triage | — | owner merges / permits merges |
| P1 | Catalog schema + import of ~230 names + search UI (T2) | P0 | none |
| P2 | Quota ledger: rebase PR #52, wire gateway, streaming (T4) | P0 | none |
| P3 | Free-tier evidence pipeline: official-page verification per provider (T2/T3) | P1 | web access to vendor docs |
| P4 | Native connectors: Anthropic, Gemini, Responses, Cohere first; then generic-OpenAI compatibility tests (T3) | P1,P2 | user API keys for live smoke tests |
| P5 | Chat persistence + streaming UI + terminal chat (T6/T12) | P2 | none |
| P6 | Client gateways Claude Code/Codex + compat records for 17 clients (T7) | P4,P5 | client installs |
| P7 | Agents: planner, DAG, workers, rescue workflow, approvals (T8/T9) | P5 | none |
| P8 | Paid section (ADR + budgets + separate ledger) | P2,P4 | none for build; real paid calls need your keys and spend approval |
| P9 | Security closure: keyring rotation tool, SSRF, rate limit, SBOM (T5) | parallel | pen-test needs tester |
| P10 | Multimodal connectors (T10) | P4 | keys |
| P11 | Installers, signing, npm, clean-host drills (T12/T14) | all | signing certs, npm owner |

## 4. Cleanup performed (decision D-006)

Removed 6 dead source files and 5 unreferenced images (≈3.9 MB). Not removed on purpose: web logo SVGs (loaded dynamically), ADRs/specs, CHANGELOG, templates. Remaining candidates need your decision: `docs/reports/PRODUCTION-CLOSURE-AUDIT-2026-12-02.md` (historical audit, superseded by the gap report), `docs/INSTALLATION.md` (8-line pointer duplicate), and Docker files if PR #54 topology is chosen.

## 5. Immediate next actions

1. P1 catalog schema + seed import.
2. Fix and rebase PR #52 (P2).
3. Owner: decide PR merges, topology (ADR-0010), and supply test keys when ready.
