# AI Gateway and Provider Connector Compatibility

Status: **Architecture and acceptance gates.** A connector listed here is not implemented until its adapter, security tests, contract tests and opt-in live smoke tests are merged.

## 1. Connector taxonomy

Free AI distinguishes four integration classes that share the existing provider registry and policy engine but are not interchangeable:

1. **Direct inference provider** — calls a model vendor API using a user-owned credential.
2. **Aggregator / AI gateway** — calls a user-owned or hosted gateway that routes to upstream models.
3. **Local inference runtime** — calls an explicitly allowlisted local model server.
4. **Agent / tool runtime** — executes an agent or exposes tools; it is not a model provider and must not be counted as an inference provider.

Every connector manifest declares protocol, endpoint class, authentication, supported operations, model discovery, streaming semantics, usage evidence, quota ownership, data path, license, terms URL, commercial-use status, region, verification time and required permissions.

## 2. Gateway candidates

| Candidate | Class | Initial integration mode | Main value | Boundary / caution |
|---|---|---|---|---|
| FreeLLMAPI | Local aggregator | User-owned local OpenAI-compatible endpoint | Local catalog, auto routes and user's own upstream keys | Local/single-user orientation; never turn it into a shared public free-token pool |
| LiteLLM | Self-hosted gateway + SDK | User-owned gateway endpoint; management adapter later | Broad provider coverage, virtual keys, budgets, fallbacks, usage and MCP | Self-host securely; audit exact release and dependencies |
| Bifrost | Self-hosted gateway | User-owned OpenAI-compatible endpoint | Provider routing, fallbacks and multimodal surfaces | Local preset uses port 8080; enable inference authentication and use a virtual key; verify OSS/Enterprise split and version-specific operations |
| OmniRoute | Self-hosted multi-provider gateway | User-owned `/v1` endpoint and dedicated inference key | Provider-prefixed model catalog, routing and provider combinations | Existing local preset only; model discovery/inference can use the generic adapter where compatible. Management API, quota/usage sync, native protocol matrix and upstream attribution are not fully integrated; every routed model must retain its own free/paid/unknown classification. |
| OpenRouter | Hosted aggregator | Direct user credential through compatible adapter | Broad hosted catalog and provider failover | Hosted third-party data path, terms, regions and fees; never classify all models as free |
| Portkey Gateway | Gateway / governance | User-owned gateway endpoint | Routing, retries, guardrails and observability | Separate open-source gateway from hosted/enterprise features |
| Cloudflare AI Gateway | Hosted gateway | User-owned account endpoint / dedicated adapter | Analytics, caching, rate controls and proxy | Cloudflare is in the request data path |
| Vercel AI Gateway | Hosted gateway | Compatible adapter or dedicated adapter | Unified model routing and observability | Hosted dependency; verify billing and API surfaces |
| New API | Self-hosted key-sharing gateway | Dedicated adapter after security review | User/team keys and quotas | Administrative credential broker, not a free model source |
| Agent Router / Envoy AI Gateway | Infrastructure gateway | Later infrastructure adapter | Kubernetes/Envoy routing and policy | Infrastructure integration, not a consumer model catalog |

Marketing model counts and monthly token estimates are not user entitlements or guaranteed quota.

## 3. Recommended implementation order

### Tier 0 — generic protocol foundations
- Harden the existing OpenAI-compatible adapter.
- Preserve response headers and request IDs as structured route evidence.
- Support explicit per-connector discovery paths and query parameters.
- Add streaming as a separately tested operation; never silently downgrade a stream.
- Add bounded retries, idempotency, timeouts, cancellation, response-size limits and sanitized errors.
- Keep the Secret Vault as the only credential store.

### Tier 1 — user-owned local gateways
1. FreeLLMAPI (ready-model discovery, route attribution, and protected read-only `/api/v1/providers/:providerId/usage` snapshot retrieval implemented; local quota reconciliation and enforcement pending).
2. OmniRoute (local OpenAI-compatible inference preset exists; versioned model discovery, quota/usage management sync and complete attribution remain pending).
3. LiteLLM (generic OpenAI-compatible connector preset; no native management/usage sync).
4. Bifrost (generic OpenAI-compatible connector preset; no native management/usage sync).
5. Ollama, LM Studio, vLLM, SGLang and llama.cpp compatible endpoints.

Local endpoints require explicit connector type, SSRF-safe DNS pinning, strict destination allowlists, tenant ownership and no browser-side secrets.

### Tier 2 — hosted gateways and aggregators
1. OpenRouter.
2. Cloudflare AI Gateway.
3. Vercel AI Gateway.
4. Portkey hosted control plane where API access and terms permit.

Users add their own accounts and credentials. Free AI must not proxy one shared account for unrelated tenants unless the provider contract expressly authorizes that managed-service/resale model.

### Tier 3 — native protocols
- Anthropic Messages, Google Gemini and OpenAI Responses.
- Image generation/editing, audio, transcription and speech.
- Video generation as asynchronous jobs.
- Reranking and batch inference.
- MCP server discovery/calls and A2A agent discovery/task exchange.

Each protocol needs its own adapter and compatibility suite. A brand name in the UI is not proof of native support.

## 4. Usage and quota model

Every request records root request ID, idempotency key, tenant/project/task/agent/worker identities, gateway ID, requested model alias, actual upstream provider/model only when authoritatively reported, provider request ID, route headers, fallback chain, retries, token/media units, measurement source, quota reservation/settlement, reset observation, price class and policy decision.

Count one logical generation once. An aggregator hop is not a second generation. A fallback is an attempt, not a second successful output. Unknown limits stay unknown. Reset times follow provider-published semantics; never guess midnight.

## 5. Security and commercial eligibility

- Never rotate identities or create accounts to evade quotas.
- Never infer free/commercial eligibility from an aggregator catalog label alone.
- Verify provider terms, privacy/training, region, card requirements, limits and commercial use.
- Paid or unknown routes remain blocked by Free-Only policy unless an authorized user explicitly changes project policy.
- Require approval before any action that may incur cost.
- Keep credentials encrypted and out of browser bundles, logs, traces and agent prompts.
- Treat connector URLs as SSRF-sensitive.
- Pin versions, verify signatures/checksums, scan dependencies and retain SBOM/provenance.

## 6. Production eligibility gate

A connector becomes Production Eligible only after unit/contract tests for every declared operation; authentication/revocation/timeout/rate-limit/malformed-response tests; SSRF/DNS-rebinding/redirect/private-network/credential-leak tests; tenant isolation tests; usage reconciliation; provider terms/privacy review; an opt-in live smoke test with a user-owned account; and monitoring, disable/rollback and operator documentation.

The UI must show exact state: planned, experimental, configured, verified, degraded, blocked or disabled.
