# Coding-agent client compatibility

Status: **DESIGN REQUIREMENTS — NOT IMPLEMENTED OR CERTIFIED**

This document describes how Free AI Mr. Joe Platform can act as a policy-controlled model gateway for external coding-agent clients. Installing or launching a client remains separate from the platform. The platform must not impersonate a vendor subscription, bypass authentication, or unlock paid-only capabilities.

## 1. Supported integration model

The platform exposes local, authenticated, loopback-bound compatibility endpoints. A user explicitly installs the official client and chooses to point it at the platform gateway. The gateway authenticates the user, applies tenant/project policy, selects an eligible model, records usage, and forwards the request through the provider adapter.

Two protocol families are required:

| Client | Client protocol | Gateway endpoint | Integration requirement |
| --- | --- | --- | --- |
| Claude Code | Anthropic Messages API | `/v1/messages` | Translate Anthropic message/content blocks, tool-use/tool-result turns, streaming events, stop reasons, and usage into the platform's normalized request/response contract. |
| Codex CLI | OpenAI Responses API | `/v1/responses` | Implement Responses input items, output items, tool calls, streaming events, response lifecycle, and usage semantics. |
| OpenAI-compatible coding clients | Chat Completions | `/v1/chat/completions` | Use the existing compatible adapter only where the client and selected model support the required feature set. |

A Chat Completions endpoint alone is not sufficient to claim Claude Code or Codex compatibility.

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

## 4. Free-only policy and user consent

- The platform routes only to models whose current billing classification is verified as eligible under the selected policy.
- Unknown pricing, trial-only credits, paid fallback routes, and stale eligibility evidence are blocked by default.
- The platform never uses a vendor subscription credential unless the user explicitly configures and authorizes that supported authentication flow.
- No account creation automation, quota evasion, identity rotation, subscription spoofing, or rate-limit circumvention is permitted.
- Provider keys remain server-side and are never injected into browser storage or exposed to the coding client.
- Users see the real upstream provider, model, billing classification, data-transfer destination, and quota impact before enabling a route.
- Project-level tool permissions and approval gates remain enforced by the platform Runtime; the gateway must not bypass them.

## 5. Rollout gates

1. Publish versioned protocol contracts and a capability matrix.
2. Implement the Anthropic Messages and OpenAI Responses gateway adapters separately from upstream provider adapters.
3. Add bounded request sizes, SSRF-safe upstream resolution, strict authentication, per-tenant quotas, and audit correlation.
4. Verify protocol behavior against supported client versions and a documented set of free upstream models.
5. Exercise streaming interruption, tool-call round trips, large contexts, malformed payloads, rate limits, and provider failures.
6. Mark each client/model pair as supported only after end-to-end evidence exists.

## 6. References

- [LiteLLM: Connect Claude Code](https://docs.litellm.ai/docs/proxy/client_setup/claude_code)
- [LiteLLM: Connect Codex CLI](https://docs.litellm.ai/docs/proxy/client_setup/codex_cli)
- [LiteLLM: Client setup and protocol trade-offs](https://docs.litellm.ai/docs/proxy/client_setup/overview)

These references demonstrate gateway configuration patterns; they do not prove that this project has implemented those protocols.
