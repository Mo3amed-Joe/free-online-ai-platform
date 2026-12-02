# OmniRoute Integration — User-Owned Gateway

Status: **Local OpenAI-compatible preset exists; complete connector and quota integration are not implemented or certified.**

Official references: [OmniRoute](https://www.omniroute.online/), [deployment guide](https://www.omniroute.online/deploy/), [API surface](https://www.omniroute.online/api/), and [provider catalog](https://www.omniroute.online/providers/).

## 1. Integration boundary

OmniRoute is an optional user-operated multi-provider AI gateway. It is not a direct model vendor and it does not create free inference capacity. It may connect upstream providers through API keys, OAuth, free-tier accounts, local models, or other supported authentication modes. Every model route therefore needs its own upstream billing, quota, region, privacy and terms classification.

Free Online AI Platform should connect to the user's own OmniRoute instance through the existing central provider gateway. Do not operate one shared OmniRoute account for unrelated tenants unless the exact upstream provider terms expressly authorize that arrangement.

## 2. Current repository support

The provider preset `omniroute-local` exists:

- Type: `LOCAL_OPENAI_COMPATIBLE`
- Default Docker-to-host URL: `http://host.docker.internal:20128/v1`
- Authentication: dedicated user-owned Bearer inference key
- Discovery: generic OpenAI-compatible model listing where supported
- Inference: generic adapter operations only where the selected model and OmniRoute version support them

This is a connection preset, not a complete native OmniRoute connector. OmniRoute documents an OpenAI-compatible local endpoint at `http://localhost:20128/v1`, a `/v1/models` catalog, and additional protocol surfaces including Anthropic Messages, OpenAI Responses and Gemini. Its client list includes OpenCode. Those capabilities belong to OmniRoute itself; they do not mean Free AI currently supports those protocols or clients. The platform does not currently provide complete OmniRoute management API integration, provider/account synchronization, quota endpoint discovery, usage reconciliation, provider health synchronization, combo/fallback governance, or a certified end-to-end route attribution contract.

## 3. User setup

1. Install and operate OmniRoute on a host/network controlled by the user.
2. Enable authentication on its inference API and create a dedicated, least-privilege inference key.
3. Keep the dashboard and management API private; do not expose the default gateway port to the public internet.
4. In Free Online AI Platform, add the OmniRoute local gateway preset or a custom OpenAI-compatible provider.
5. Set the base URL to the user's reachable `/v1` endpoint and store the inference key in the Free AI Secret Vault.
6. Discover models and inspect each exact model ID. Preserve provider prefixes returned by OmniRoute.
7. Do not enable a model until its upstream billing class, eligibility, privacy, region and terms are verified.

For a Docker-hosted Free AI API connecting to an OmniRoute process on the same host, the preset uses `host.docker.internal`. Linux deployments must ensure the Compose host-gateway mapping is available; otherwise use a private, explicitly allowlisted network endpoint. Never weaken SSRF protections to make an arbitrary URL work.

## 4. Billing and quota rules

OmniRoute's published provider catalog distinguishes API-key, no-auth, OAuth, web-cookie, local, search, audio, upstream-proxy and other provider classes. It advertises a large free-tier catalog, but these are upstream offers and may change. Do not infer free status from the gateway, provider name, model name, or a "free" label alone.

Required model metadata:
- Actual upstream provider and model identity, when authoritatively available.
- Billing class: verified permanent free, verified limited free, trial/credit, paid, self-hosted, or unknown.
- Provider account/key reference and quota owner.
- Region, rate limits, reset semantics, and evidence expiry.
- Privacy/training/retention and capability metadata.
- Gateway and upstream request IDs, fallback chain, retries, and measured usage.

Unknown, stale, trial, paid, or unattributed routes remain blocked under Free-Only policy unless the user explicitly changes policy and authorizes any potential cost. A local OmniRoute process does not make its upstream models self-hosted.

Do not chain gateways or rotate identities to evade quotas, provider rate limits, account eligibility, or provider terms. If a future peer chain is enabled, require explicit allowlists, hop limits, loop detection and one logical usage record.

## 5. Integration work still required

1. Add a versioned OmniRoute connector manifest with supported version range and API capabilities.
2. Discover models through the authenticated inference API and preserve exact provider-prefixed IDs.
3. Add optional, separately authorized management/usage synchronization; never reuse an inference key for privileged management endpoints.
4. Normalize upstream provider/model attribution and fallback headers into `ProviderUsage`.
5. Add quota snapshot polling and reconcile it with Free AI's own atomic per-key/per-agent ledger; do not treat snapshots as an atomic reservation mechanism.
6. Support streaming, Responses, Anthropic Messages, embeddings and media only through explicit capability-gated adapters.
7. Validate SSRF, DNS rebinding, redirects, local-network allowlists, response-size limits and credential redaction.
8. Verify with an opt-in live smoke test against a user-owned OmniRoute instance and a known eligible upstream model.

## 6. Acceptance gates

- A disabled or unhealthy OmniRoute connection cannot execute requests.
- A missing/invalid inference key fails without logging the secret.
- Model discovery preserves upstream model IDs and does not infer free pricing.
- Paid, trial, unknown, stale or unsupported models are blocked by Free-Only policy.
- Usage attribution does not double-count the gateway hop and upstream generation.
- Quota exhaustion and provider Retry-After are respected.
- Local gateway URLs are SSRF-safe and tenant/project scoped.
- Streaming or native protocol support is not advertised unless verified against the exact OmniRoute version.
