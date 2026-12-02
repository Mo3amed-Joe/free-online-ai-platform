# Coding-agent client compatibility

Status: **DESIGN REQUIREMENTS — NOT IMPLEMENTED OR CERTIFIED**

This document describes how Free Online AI Platform can act as a policy-controlled model gateway for external coding-agent clients. Installing or launching a client remains separate from the platform. The platform must not impersonate a vendor subscription, bypass authentication, or unlock paid-only capabilities.

## 1. Supported integration model

The platform exposes local, authenticated, loopback-bound compatibility endpoints. A user explicitly installs the official client and chooses to point it at the platform gateway. The gateway authenticates the user, applies tenant/project policy, selects an eligible model, records usage, and forwards the request through the provider adapter.

Two protocol families are required:

| Client | Client protocol | Gateway endpoint | Integration requirement |
| --- | --- | --- | --- |
| Claude Code | Anthropic Messages API | `/v1/messages` | Translate Anthropic message/content blocks, tool-use/tool-result turns, streaming events, stop reasons, and usage into the platform's normalized request/response contract. |
| Codex CLI | OpenAI Responses API | `/v1/responses` | Implement Responses input items, output items, tool calls, streaming events, response lifecycle, and usage semantics. |
| OpenAI-compatible coding clients | Chat Completions | `/v1/chat/completions` | Use the existing compatible adapter only where the client and selected model support the required feature set. |
| OpenCode | Client-configured OpenAI-compatible or Anthropic provider, depending on selected mode/version | Future authenticated gateway endpoint | Add OpenCode configuration and verify streaming, tool calls, model IDs, cancellation and usage attribution; not currently certified. |

A Chat Completions endpoint alone is not sufficient to claim Claude Code or Codex compatibility. OpenCode is a coding-agent client, not an upstream inference provider; its presence does not add model supply or quota.

## 2. Claude Code

Claude Code uses the Anthropic Messages protocol. A gateway integration therefore needs a compatible `/v1/messages` endpoint and explicit client-side endpoint configuration, such as the supported Anthropic base URL and gateway authentication environment settings.

Model aliases must be mapped deliberately. A free non-Anthropic model must not be presented as a genuine Claude model. The UI should label the actual upstream provider and model, and the client configuration must use a gateway alias accepted by the selected client version.

Before enabling a model, verify:
- Messages request/response mapping and content blocks.
- Tool-use and tool-result round trips, if the model and client support them.
- Streaming event order, cancellation, and partial output handling.
- Context window and output limits.
- Usage accounting and model identity in audit records.
- Privacy and billing eligibility for the actual upstream model.

## 3. Codex

Codex custom-provider integration requires an OpenAI Responses-compatible gateway. The platform must not assume that an OpenAI Chat Completions-compatible provider automatically supports the Responses API.

Before enabling a model, verify:
- Responses request input and output item semantics.
- Function/tool call lifecycle and tool output submission.
- Streaming events and response completion semantics.
- Model metadata, context-window declarations, and output limits.
- Usage accounting, retries, cancellation, and idempotency.
- Any client-version-specific custom provider configuration requirements.

## 4. OpenCode

OpenCode is an external coding-agent client. OmniRoute's public integration catalogue lists OpenCode as a supported client, but that does not imply that Free Online AI Platform currently exposes the compatible gateway surface. OpenCode must ultimately connect to a user-owned Free AI gateway credential and must not receive any upstream provider API key. The platform's current API does not yet expose a certified OpenAI-compatible gateway endpoint for OpenCode; the existing project AI endpoint is an application API, not a drop-in OpenAI/Anthropic endpoint.

Required before claiming OpenCode support:
- Implement a dedicated, authenticated gateway token with tenant/user/project scope and revocation.
- Expose the exact protocol endpoint(s) required by supported OpenCode versions.
- Preserve streaming, tool/function calls, structured output, context limits, cancellation and usage.
- Return the actual upstream provider/model and billing classification.
- Enforce per-user/project/agent quota reservations before forwarding requests.
- Keep all upstream credentials in the server-side Secret Vault.
- Document a versioned OpenCode configuration example only after a clean client smoke test.

Do not configure OpenCode directly with a provider key if the intent is to enforce Free AI policy and quotas.

## 5. Free-only policy and user consent

- The platform routes only to models whose current billing classification is verified as eligible under the selected policy.
- Unknown pricing, trial-only credits, paid fallback routes, and stale eligibility evidence are blocked by default.
- The platform never uses a vendor subscription credential unless the user explicitly configures and authorizes that supported authentication flow.
- No account creation automation, quota evasion, identity rotation, subscription spoofing, or rate-limit circumvention is permitted.
- Provider keys remain server-side and are never injected into browser storage or exposed to the coding client.
- Users see the real upstream provider, model, billing classification, data-transfer destination, and quota impact before enabling a route.
- Project-level tool permissions and approval gates remain enforced by the platform Runtime; the gateway must not bypass them.

## 6. Rollout gates

1. Publish versioned protocol contracts and a capability matrix.
2. Implement the Anthropic Messages and OpenAI Responses gateway adapters separately from upstream provider adapters.
3. Add bounded request sizes, SSRF-safe upstream resolution, strict authentication, per-tenant quotas, and audit correlation.
4. Verify protocol behavior against supported client versions and a documented set of free upstream models.
5. Exercise streaming interruption, tool-call round trips, large contexts, malformed payloads, rate limits, and provider failures.
6. Mark each client/model pair as supported only after end-to-end evidence exists.


## 7. Client configuration references

The following are the documented client-side settings for a future compatible gateway. They are **not working configuration for this repository yet**, because the required endpoints and gateway-token lifecycle have not been implemented.

### Claude Code (future)

Claude Code documents `ANTHROPIC_BASE_URL` for routing requests through a proxy or gateway and `ANTHROPIC_AUTH_TOKEN` for a custom Bearer token:

```bash
export ANTHROPIC_BASE_URL="https://<free-ai-gateway-host>"
export ANTHROPIC_AUTH_TOKEN="$FREE_AI_GATEWAY_TOKEN"
claude
```

The gateway must expose the Anthropic Messages API at the path Claude Code requests, preserve the required Anthropic headers and content blocks, and stream valid server-sent events. The token must be a scoped Free AI gateway credential, not a Claude.ai subscription session token. Claude Code must remain the unmodified binary distributed by Anthropic; the platform may provide configuration guidance but must not modify the binary or disable its built-in authentication methods.

### Codex CLI (future)

Codex supports custom model providers and documents `wire_api = "responses"`. Its `env_key` field names an environment variable; it does not contain the secret itself:

```toml
model = "free-model-alias"
model_provider = "free-ai"

[model_providers.free-ai]
name = "Free Online AI Platform"
base_url = "https://<free-ai-gateway-host>/v1"
env_key = "FREE_AI_GATEWAY_TOKEN"
wire_api = "responses"
```

Set the secret in the user's shell or credential helper, not in the TOML file:

```bash
export FREE_AI_GATEWAY_TOKEN="<scoped-token-issued-by-free-ai>"
codex
```

Codex appends the Responses endpoint to the configured base URL. The gateway must implement the Responses API contract and streaming lifecycle; a Chat Completions-only endpoint is insufficient. Put custom provider configuration in the user's `~/.codex/config.toml`: current Codex documentation says project-local `.codex/config.toml` cannot override `model_provider` or `model_providers`.

## 8. Authentication, billing, and execution boundaries

- The platform's current API authenticates browser and API requests with user sessions. It does not yet issue dedicated, revocable, project-scoped gateway tokens for third-party coding clients.
- No `/v1/messages` or `/v1/responses` endpoint is implemented in this repository today.
- The current OpenAI-compatible adapter does not support streaming. This blocks a complete interactive coding-client integration.
- Do not collect, proxy, store, or reuse Claude.ai subscription cookies, OAuth sessions, or plan credentials to obtain inference for other users. Anthropic's published terms prohibit third-party developers from offering Claude.ai login in their own applications or routing Free/Pro/Max/Ultra subscription credentials on users' behalf. Claude Code must be installed and run unmodified, and each end user must authenticate with their own eligible API key, subscription plan, or third-party provider credential under their own agreement.
- The intended free route uses the user's authorized API key for an upstream provider whose model is independently verified as free, or a local self-hosted model. The client gateway must display the actual upstream model and provider; it must not impersonate a Claude or OpenAI model.
- Claude Code and Codex execute tools in the user's local environment according to their own permission/sandbox settings. That local tool execution is not automatically governed by the platform's isolated Runtime. A future bridge must be explicit, separately authorized, and fail closed.
- No feature may bypass provider quotas, account eligibility, regional limits, subscription entitlements, or rate limiting.

## 9. Official references

- [Claude Code environment variables](https://code.claude.com/docs/en/env-vars) — `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN`.
- [Claude Code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) — API credentials versus Claude.ai subscription credential handling.
- [Codex advanced configuration](https://developers.openai.com/codex/config-advanced) — custom providers, `env_key`, and Responses wire API.

## 10. References

- [LiteLLM: Connect Claude Code](https://docs.litellm.ai/docs/proxy/client_setup/claude_code)
- [LiteLLM: Connect Codex CLI](https://docs.litellm.ai/docs/proxy/client_setup/codex_cli)
- [LiteLLM: Client setup and protocol trade-offs](https://docs.litellm.ai/docs/proxy/client_setup/overview)

These references demonstrate gateway configuration patterns; they do not prove that this project has implemented those protocols.
