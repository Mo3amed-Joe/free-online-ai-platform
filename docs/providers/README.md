# Providers

Two different things are called "provider" in this project; keep them apart.

| | What it is | Where |
| --- | --- | --- |
| **Directory entry** | A row in the 180-entry inventory with an access type. Information only | [Catalog](catalog.md); `GET /api/v1/catalog/providers` |
| **Connection** | A configured endpoint, with an optional encrypted key, that the platform can call | **Providers** or **AI Ecosystem** screen |

A directory entry is **not** support. Support means a connection that has passed a real test.

## Integration status in the directory

Each entry carries an integration record derived from real code:

| Field | Values |
| --- | --- |
| `systemType` | provider, access platform, gateway, local runtime, coding client, API management, unclassified |
| `integrationStatus` | what exists today (for example a connection preset, or directory-only) |
| `keyRequirement` | whether a key is needed |
| `verification` | `{ mockTested, realVerified: false }`. `realVerified` is false for every entry |

Filter: `GET /api/v1/catalog/providers?systemType=GATEWAY&integrationStatus=...&keyRequirement=...&q=...`.

## Connecting a key-issuing provider

The 19 ready-made presets currently configure OpenAI-compatible endpoints. They are templates, not vendor verification. 19 have presets (OpenRouter, Groq, DeepSeek, Cerebras, Mistral, Fireworks AI, OpenAI, NVIDIA NIM, xAI, Google AI Studio's OpenAI-compatible endpoint, Cloudflare Workers AI, LiteLLM, Bifrost, FreeLLMAPI, OmniRoute, Ollama, LM Studio, vLLM, SGLang). A preset fills the base URL and documentation link; it does **not** imply a free tier. Pricing and free status are `UNKNOWN` until verified, so those models stay off the free route.

Native adapters for Anthropic, Gemini, Cohere and Bedrock exist (provider types `ANTHROPIC`, `GEMINI`, `COHERE`, `BEDROCK`). They were written from public vendor documentation and tested with mock upstreams only; none is verified against a real account. Text chat only; Bedrock has no streaming and takes a JSON secret (`accessKeyId`, `secretAccessKey`, optional `sessionToken`, `region`).

Declared limits per provider: `GET/PUT /api/v1/providers/{providerId}/quota` (requests or tokens per minute/day/month, UTC windows). Limits are what the operator states, not vendor-verified; requests over a limit are refused before any upstream call. Enforcement reserves the request (and the caller's `max_tokens` bound) atomically, so concurrent requests cannot overshoot a limit; the reservation is then replaced by the provider-reported token count, or the token estimate is dropped when none was reported. PostgreSQL 16 acceptance testing has since been completed: 11 quota checks passed across four OS processes (100 attempts against a limit of 40 yielded exactly 40 successes). Reservations remain counters without per-reservation IDs or expiry; a crashed reservation remains counted until its quota window ends. See [migration verification](../development/migrations.md).
