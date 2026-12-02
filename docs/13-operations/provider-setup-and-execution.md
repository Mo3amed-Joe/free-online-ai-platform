# Configure providers and inspect model offers

## Connector types currently implemented

The API currently registers two protocol adapters:

- `OPENAI_COMPATIBLE`: remote OpenAI-compatible HTTPS endpoints. Credentials must not be embedded in URLs.
- `LOCAL_OPENAI_COMPATIBLE`: local loopback endpoints on the same host. Remote private-network endpoints require a separately reviewed and explicit network policy; arbitrary private-network access is not allowed.

These are protocol adapters, not dedicated native integrations for every brand in the ecosystem inventory. The searchable provider/client/gateway inventory is maintained in `apps/web/src/provider-ecosystem-catalog.js` and shown in the Providers workspace.

## Current endpoint presets

The UI includes a limited set of executable endpoint presets. The full catalog is broader; a catalog entry is not automatically an executable connector. See [provider ecosystem and connector coverage](../integrations/PROVIDER-PRESETS.md).

Cloud presets begin with pricing and free-tier status `UNKNOWN`. A preset is not evidence of a free tier. Review official pricing, quota, region, terms and privacy evidence for the exact model before enabling it.

## Local model servers

For a local service on the same computer, use loopback endpoints such as:

| Local server | Default API base URL | Official documentation |
|---|---|---|
| Ollama | `http://127.0.0.1:11434/v1` | https://docs.ollama.com/openai |
| LM Studio | `http://127.0.0.1:1234/v1` | https://lmstudio.ai/docs/app/api/endpoints/openai |
| vLLM | `http://127.0.0.1:8000/v1` | https://docs.vllm.ai/en/latest/serving/openai_compatible_server/ |
| SGLang | `http://127.0.0.1:30000/v1` | https://docs.sglang.ai/basic_usage/openai_api.html |

The model server should bind to loopback when running on the same host. Restrict access with the host firewall and enable authentication where supported. Do not expose local inference ports to the public internet or an untrusted LAN.

Local models are classified `SELF_HOSTED`, not `VERIFIED_FREE`. Hardware, electricity, hosting, model licenses and data-handling obligations still apply.

## FreeLLMAPI model discovery

For a user-owned FreeLLMAPI installation, inspect its configured model list using the endpoint and key assigned by that installation:

```sh
curl -fsS http://127.0.0.1:3001/v1/models \
  -H "Authorization: Bearer $FREELLMAPI_API_KEY" \
  | jq -r '.data[].id'
```

The port and key are installation-specific. Model discovery returns model identifiers; it does not establish pricing, free eligibility or remaining quota. Keep upstream provider/model attribution and reconcile usage before allowing an offer into free-only agent routing.

## Configure a provider

1. Sign in with provider-management permission.
2. In **Providers**, choose a compatible preset or enter a custom endpoint.
3. Store the user's own provider key in the platform's encrypted credential vault. Never expose upstream keys to agents or client applications.
4. Test the connection and discover model identifiers.
5. Review each model's official pricing, free-tier limits, privacy terms, region, capabilities and account requirements.
6. Keep unknown or expired offers disabled and classified as `UNKNOWN`.

Connection testing and model discovery do not issue an inference request and do not prove live inference compatibility.

## Free-only agent eligibility

The model offer is the billing and quota unit—not the provider brand or gateway.

- `FREE_PERMANENT`: verified from current official pricing for the exact model/region/account.
- `FREE_LIMITED`: verified free allowance with enforceable quota and reset semantics.
- `TRIAL_CREDIT`: promotional credit; not permanent free.
- `PAID`: paid usage or subscription requirement.
- `SELF_HOSTED`: runs on the user's own compute; infrastructure costs still apply.
- `UNKNOWN`: insufficient, stale or conflicting evidence.

Free-only agents may use only verified permanent-free offers, verified limited-free offers with remaining enforced quota, and explicitly allowed self-hosted models. Paid and trial offers stay in a separate user-controlled area. Unknown offers fail closed.

## Quotas and attribution

Before an offer is enabled, record RPM, TPM, RPD, TPD, concurrency, reset window/time zone, region and account prerequisites where published. Usage must be attributed to tenant, user, agent, project, provider credential, provider and model. Reserve quota before dispatch, settle from measured usage, release unused reservations, and make settlement idempotent. Reconcile gateway snapshots with upstream usage where available. Never rotate keys or accounts to evade provider limits or terms.

## Operational limitations

- The generic adapter is not native protocol parity for every provider.
- Streaming, Anthropic Messages, OpenAI Responses, Gemini-native, media-generation and client-specific protocol support must be verified independently.
- Claude Code, Codex CLI, Cline, OpenCode, Qwen Code, Roo Code and similar products are coding-agent clients, not model providers. Supporting them requires client-facing compatible APIs, sessions, streaming and governed tool execution.
- Do not label a catalog item production-supported until its authentication, protocol, model discovery, pricing, quota, privacy, region, security and runtime acceptance gates are complete.
