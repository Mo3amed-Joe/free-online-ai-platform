# Provider presets and gateway connectors

This guide describes the currently configured OpenAI-compatible presets. A preset supplies an endpoint and documentation link; it does not prove that a provider key is valid, a model is available, or inference is free.

## Cloud providers

| Provider | Base URL | Protocol | Pricing classification |
| --- | --- | --- | --- |
| OpenRouter | `https://openrouter.ai/api/v1` | OpenAI-compatible | Unknown until verified |
| Groq | `https://api.groq.com/openai/v1` | OpenAI-compatible | Unknown until verified |
| DeepSeek | `https://api.deepseek.com` | OpenAI-compatible | Unknown until verified |
| Cerebras | `https://api.cerebras.ai/v1` | OpenAI-compatible | Unknown until verified |
| Mistral | `https://api.mistral.ai/openai/v1` | OpenAI-compatible | Unknown until verified |
| Fireworks AI | `https://api.fireworks.ai/inference/v1` | OpenAI-compatible | Unknown until verified |
| NVIDIA NIM | `https://integrate.api.nvidia.com/v1` | OpenAI-compatible | Unknown until verified |
| xAI / Grok | `https://api.x.ai/v1` | OpenAI-compatible | Unknown until verified |
| Google AI Studio | `https://generativelanguage.googleapis.com/v1beta/openai/` | Gemini OpenAI-compatibility layer | Unknown until verified |
| Cloudflare Workers AI | `https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1` | OpenAI-compatible | Unknown until verified |

For Cloudflare, replace `ACCOUNT_ID` with the account identifier from the Cloudflare dashboard before saving the provider. Use a Cloudflare API token with only the permissions required for Workers AI. The OpenAI-compatible Workers AI API currently documents chat-completions and embeddings; other operations are not implied by this preset.

Google's OpenAI-compatible endpoint is a compatibility layer, not full Gemini API parity. Provider-native tools, modalities, parameters and streaming behavior may differ. Use a dedicated native adapter before claiming full Gemini feature coverage.

## Local and gateway connectors

| Connector | Container-reachable base URL | Notes |
| --- | --- | --- |
| FreeLLMAPI | `http://host.docker.internal:3001/v1` | Run FreeLLMAPI locally and use its unified key. It is a local gateway, not the hosted free quota of this platform. |
| OmniRoute | `http://host.docker.internal:20128/v1` | Run OmniRoute locally, create a gateway key, and use a model ID returned by its `/v1/models` endpoint. |
| LiteLLM | `http://host.docker.internal:4000/v1` | Local OpenAI-compatible gateway. |
| Bifrost | `http://host.docker.internal:8080/v1` | Local OpenAI-compatible gateway. |
| Ollama | `http://host.docker.internal:11434/v1` | Local inference; no cloud provider key required by default. |
| LM Studio | `http://host.docker.internal:1234/v1` | Local inference; enable its local server first. |
| vLLM | `http://host.docker.internal:8000/v1` | Local OpenAI-compatible server. |
| SGLang | `http://host.docker.internal:30000/v1` | Local OpenAI-compatible server. |

These hostnames are intended for the platform API running inside Docker Desktop/Engine. If a gateway runs on another machine, use its reachable HTTPS URL and apply an explicit network policy. LiteLLM, Bifrost, FreeLLMAPI and OmniRoute are routing gateways, not proof of local model inference; their preset billing classification remains UNKNOWN because the upstream model may be paid. Only Ollama, LM Studio, vLLM and SGLang are marked SELF_HOSTED by these presets.

## Custom gateway

For an endpoint not listed above, add a provider using the existing OpenAI-compatible or local OpenAI-compatible provider type. Supply its exact API root ending in `/v1`, authentication mode, API key, and a model identifier obtained from that gateway. Do not append `/chat/completions` to the base URL.

`omniroute.online`, other hosted routers, and private gateway deployments must be configured using their actual API base URL and authentication instructions. Do not infer an endpoint from a brand name or domain alone.

## OpenCode and coding-agent clients

OpenCode is a coding-agent client, not itself an inference provider. It can be configured to call an OpenAI-compatible server such as a platform-connected local gateway. The platform's current provider preset is OmniRoute/FreeLLMAPI as an upstream gateway; native OpenCode project/session orchestration is a separate integration and is not claimed by these provider presets.

## Free-only policy and quotas

- All presets default to `pricingMode: UNKNOWN` and `freeTierStatus: UNKNOWN`, except local gateways marked `SELF_HOSTED`.
- Never change an offer to `FREE_PERMANENT` based only on a provider name, marketing page, community list, or model availability.
- Record the exact model ID, region, account prerequisites, official pricing/limits evidence, verification timestamp and expiry before enabling free-only routing.
- Provider quotas belong to the upstream account/key. The platform must not rotate accounts or credentials to bypass quotas or provider terms.
- If the upstream does not return usage, mark usage unavailable or estimated; do not fabricate remaining quota.

## Official protocol references

- [NVIDIA NIM API reference](https://docs.api.nvidia.com/nim/reference/llm-apis)
- [xAI API reference](https://api.x.ai/docs/)
- [Google Gemini OpenAI compatibility](https://ai.google.dev/gemini-api/docs/openai)
- [Cloudflare Workers AI OpenAI compatibility](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/)
- [FreeLLMAPI API reference](https://github.com/emmgmm/FreeLLMAPI/blob/main/docs/en/api/01-rest-api.md)
- [OmniRoute API reference](https://github.com/cheaper-inference/OmniRoute)
- [OpenCode model/provider configuration](https://opencode.ai/docs/models)
