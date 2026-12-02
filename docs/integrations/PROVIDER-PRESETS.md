# Provider presets and ecosystem connector coverage

The application has two distinct layers:

1. **Ecosystem catalog** — the inventory in `apps/web/src/provider-ecosystem-catalog.js`. It includes coding clients, hosted gateways, self-hosted gateways, direct providers, inference services, cloud AI platforms, local model servers, multimodal APIs and API-management infrastructure.
2. **Executable connectors** — provider adapters and presets that have actually been implemented and verified. A catalog entry is not automatically an executable connector.

The workspace Providers page exposes the full searchable catalog. Entries marked `CATALOG_ONLY` are visible for coverage planning, but must not be described as connected, production-supported, free, or compatible until their integration gates pass.

## Integration classification

| Kind | Examples | What the platform must implement |
| --- | --- | --- |
| Coding-agent client | Claude Code, Codex CLI, Cline, OpenCode, Roo Code, Goose, Cursor | Client protocol endpoint, authentication, project/session lifecycle, streaming, tool permissions and version acceptance |
| Hosted gateway / aggregator | OpenRouter, Vercel AI Gateway, Eden AI, Requesty, Portkey, Unify, CometAPI | Provider auth, model discovery, upstream attribution, routing, usage, pricing and quota reconciliation |
| Self-hosted gateway | OmniRoute, FreeLLMAPI, LiteLLM, Bifrost, New API, One API, CLIProxyAPI | Local/remote endpoint validation, gateway key vaulting, health, model discovery, per-upstream billing and usage attribution |
| Direct model provider | OpenAI, Anthropic, Google AI, DeepSeek, Mistral, Cohere, xAI, Z.ai | Native auth and protocol adapter, model catalogue, official terms, price, limits, regions and usage |
| Inference provider | Groq, Cerebras, SambaNova, Together AI, NVIDIA NIM, Cloudflare Workers AI | Inference protocol, key scopes, model/region availability, quota and usage |
| Cloud AI platform | Bedrock, Azure AI Foundry, Vertex AI, watsonx, OCI Generative AI | Cloud IAM, account/project/region configuration, native request signing and billing attribution |
| Local model server | Ollama, LM Studio, LocalAI, vLLM, llama.cpp, SGLang | Local endpoint discovery, process/health checks, model inventory, local resource metering and access controls |
| Multimodal API | fal.ai, Replicate, Runway, Kling, Luma, Stability AI, ElevenLabs, Deepgram | Task-specific image/video/audio jobs, asynchronous status, asset handling, usage and content safety |
| API management | Kong, APISIX, Tyk, Higress, Envoy, agentgateway | Gateway deployment/configuration and policy integration; these are not automatically model providers |

Some products legitimately appear in more than one category. The catalog keeps category roles separate; duplicate names across roles do not imply duplicate model providers.

## Current executable presets

The current preset file is `apps/web/src/provider-presets.js`. It contains endpoint presets for a subset of providers and local gateways, mostly using the generic OpenAI-compatible adapter. This does **not** establish native protocol parity or a dedicated integration for every listed company.

Every cloud preset starts with `pricingMode: UNKNOWN` and `freeTierStatus: UNKNOWN`. Local inference endpoints may be classified as `SELF_HOSTED`; a local gateway that proxies remote upstreams must retain each upstream model's own billing classification.

## Free-only agent policy

The model offer—not the provider brand or gateway—is the unit of free/paid classification:

- `FREE_PERMANENT`: official pricing evidence confirms no charge for the exact model, region and account conditions.
- `FREE_LIMITED`: official documentation confirms a free allowance with quotas or a reset window.
- `TRIAL_CREDIT`: promotional or time-limited credits; never presented as permanent free.
- `PAID`: paid usage or subscription requirement.
- `SELF_HOSTED`: inference runs on the user's own local/hosted compute; compute and infrastructure costs remain the operator's responsibility.
- `UNKNOWN`: insufficient, expired or conflicting evidence.

Only verified `FREE_PERMANENT`, verified `FREE_LIMITED` within an enforced remaining quota, and explicitly allowed `SELF_HOSTED` models may be routed to free-only agents. Trial and paid offers remain in the separate paid/experimental area unless the user explicitly authorizes them there. Unknown offers fail closed.

For each model offer, store the exact model ID, source provider, region, account prerequisites, protocol/capabilities, official pricing and terms URLs, RPM/TPM/RPD/TPD/concurrency limits, reset window/time zone, privacy and retention terms, observed usage, verification timestamp and expiry. Quota reservations must be attributed to tenant, user, agent, project, credential, provider and model. Never rotate keys or accounts to bypass provider limits.

## FreeLLMAPI model discovery

For a user-owned FreeLLMAPI instance exposing the endpoint shown in its configuration, the operator can inspect the model IDs with:

```sh
curl -fsS http://127.0.0.1:3001/v1/models \
  -H "Authorization: Bearer $FREELLMAPI_API_KEY" \
  | jq -r '.data[].id'
```

The endpoint and key are user-configured values; do not assume every installation uses port 3001 or the same authentication key. Model discovery returns IDs, not proof that those models are free or that quota is available. Preserve upstream model attribution and reconcile usage before enabling a model for agents.

## Client integration boundaries

Claude Code, Codex CLI, Cline, OpenCode, Qwen Code, Roo Code, Goose, Crush, Kilo, Cursor and the other coding clients are not upstream model providers. Supporting them requires compatible client-facing APIs and session/tool semantics. A provider's OpenAI-compatible endpoint alone does not prove that the platform can act as a compatible gateway for all clients. Never expose upstream provider keys to a coding client; issue scoped platform credentials and enforce project, model, free-only and tool policies at the gateway.

## Required connector acceptance gates

1. Official API and version identified; protocol and streaming behavior documented.
2. Authentication, key scopes, rotation, secret storage and revocation verified.
3. Model discovery and exact model-ID preservation verified.
4. Pricing/free tier, terms, region, account requirements and limits captured from official sources.
5. Quota reservation, settlement, reset and upstream attribution implemented.
6. Privacy, retention, data residency and training policies recorded.
7. SSRF protections, DNS/IP validation, TLS, redirect restrictions and egress policy applied to custom endpoints.
8. Errors, retries, idempotency, rate limits and cancellation mapped safely.
9. Usage reconciliation and audit attribution verified.
10. Native desktop/runtime and API compatibility acceptance recorded before the entry is marked production-supported.

A catalog entry remains `CATALOG_ONLY` until these gates have evidence. Do not claim that every listed service is already connected merely because it appears in the inventory.
