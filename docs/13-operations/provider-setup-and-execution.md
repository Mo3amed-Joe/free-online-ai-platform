# Configure a provider and run a project request

## Supported connector types

The API currently registers two connectors:

- `OPENAI_COMPATIBLE` for remote OpenAI-compatible endpoints. The endpoint must
  use HTTPS and must not embed credentials in its URL.
- `LOCAL_OPENAI_COMPATIBLE` for an explicitly local endpoint. The URL must
  use a loopback hostname/address or the exact Docker host-gateway hostname
  `host.docker.internal`; the gateway pins that hostname to RFC1918/ULA
  addresses only. A remote endpoint cannot use this connector.

These are protocol-compatible connectors, not dedicated integrations for
specific provider brands. Provider access is limited to these documented
protocol-compatible connectors.

## Provider connection presets

The Providers screen includes setup presets for the following compatible
endpoints. Selecting a preset fills the display name, provider key, and base
URL; cloud providers require your own API key, while the local Ollama/LM Studio presets do not.

| Preset | Base URL | Official documentation |
|---|---|---|
| OpenRouter | https://openrouter.ai/api/v1 | https://openrouter.ai/docs |
| Groq | https://api.groq.com/openai/v1 | https://console.groq.com/docs/openai |
| DeepSeek | https://api.deepseek.com | https://api-docs.deepseek.com/quick_start/agent_integrations/ |
| Cerebras | https://api.cerebras.ai/v1 | https://inference-docs.cerebras.ai/ |
| Mistral | https://api.mistral.ai/openai/v1 | https://docs.mistral.ai/inference/conversations/chat-completion |
| Fireworks AI | https://api.fireworks.ai/inference/v1 | https://docs.fireworks.ai/ |
| OpenAI | https://api.openai.com/v1 | https://platform.openai.com/docs/api-reference |
| Ollama (local host) | http://host.docker.internal:11434/v1 | https://docs.ollama.com/openai |
| LM Studio (local host) | http://host.docker.internal:1234/v1 | https://lmstudio.ai/docs/app/api/endpoints/openai |

These are endpoint presets for the generic OpenAI-compatible adapter, not
dedicated native integrations. Provider/model feature support may differ.
Every cloud preset starts with billing and free-tier classification set to
UNKNOWN. A preset is not evidence of a free tier. Review the provider's
current official pricing, quotas, and privacy terms before changing those
fields or enabling a model. Paid usage must remain blocked unless explicitly
allowed by platform policy.

### Local models from the host machine

The Docker Compose API service maps host.docker.internal to the Docker host
gateway. This lets the local connector reach Ollama on port 11434 or LM Studio
on port 1234 without treating those addresses as public remote providers.

The model server must listen on an interface reachable from Docker, not only
127.0.0.1. For Ollama, configure OLLAMA_HOST=0.0.0.0:11434 before starting
the service. For LM Studio, enable its local server and allow access from the
Docker host network. Restrict the host firewall to the Docker bridge/Desktop
network and do not expose these model ports to the public internet or an
untrusted LAN. The gateway pins DNS resolution and accepts only RFC1918/ULA
addresses for this explicit host-gateway connector.

Local models are classified SELF_HOSTED, not VERIFIED_FREE. Hardware,
electricity, model licenses, and data-handling obligations still apply.

## Configure a provider

1. Sign in as a user with provider-management permission.
2. In **Providers**, configure the connector type, endpoint, and supported
   authentication. Keep credentials out of URLs and documentation. Provider
   secrets are stored by the API and are not returned in provider-list
   responses.
3. Test the connection and discover the endpoint's model catalog.
4. Review each model's authoritative pricing, privacy terms, and capabilities.
   Catalog discovery does not establish price, free quota, data residency, or
   model capability.
5. Keep unknown values classified as `UNKNOWN`. Set privacy approval,
   capabilities, pricing, and availability only from evidence.

Connection testing checks health or discovers models; it does not issue a
model-inference request. The current gateway adapter does not support
streaming. Neither a successful connection test nor model discovery proves
that inference will succeed.

## Model eligibility and project requests

The project request flow routes through the central provider gateway. The API
rechecks project authorization and model eligibility before dispatch. The
free-first policy permits only enabled, available, privacy-approved,
text-generation models with `SELF_HOSTED` billing, or `FREE` billing plus
`VERIFIED_FREE` status. Other billing/free-tier combinations are blocked. The
workspace form sets `maxFallbacks` to zero. API callers may request up to two
fallback attempts for retryable provider errors, subject to their selected
model and provider constraints.

1. Create or open a project.
2. From **Run a project request**, choose an eligible model, enter a prompt,
   and submit the request.
3. The API dispatches the request through the provider gateway and returns
   routing evidence and token usage when provided by the endpoint.

The project request route is covered by PostgreSQL E2E tests using a mock
provider. Successful inference with a live external model and browser
acceptance with a configured live model have not been verified. Review the
provider's data-handling terms before sending sensitive project information.

## Live gateway smoke test

After configuring and enabling a provider/model in the web console, run a real
request through the authenticated Free AI API gateway. This verifies more than
the provider connection check: it exercises session authentication, project
authorization, model policy, encrypted credential retrieval, the remote
adapter, inference response parsing, and usage reporting.

Requirements before running:

- Complete owner bootstrap and change the temporary password.
- Create a project and use a user who has permission to submit project
  executions.
- Configure the provider and run **Test connection**.
- Enable the provider and the model. The model must have verified
  `FREE/VERIFIED_FREE` or `SELF_HOSTED` classification, required capability
  metadata, privacy approval, and official documentation URL.
- Record the exact tenant ID, project ID, provider key, and model identifier.

From the repository root, enter credentials interactively so the password is
not placed in shell history:

```bash
export API_BASE_URL="$(bash scripts/free-ai api-url)"
export WEB_ORIGIN="$(bash scripts/free-ai url)"
read -r -p "Tenant ID: " TENANT_ID; export TENANT_ID
read -r -p "Username: " USERNAME; export USERNAME
read -r -s -p "Password: " PASSWORD; echo; export PASSWORD
read -r -p "Project ID: " PROJECT_ID; export PROJECT_ID
read -r -p "Provider key: " PROVIDER_KEY; export PROVIDER_KEY
read -r -p "Model ID: " MODEL_KEY; export MODEL_KEY
node scripts/live-provider-smoke.mjs
unset PASSWORD
```

The script sends one short chat request with a 16-token output limit. It prints
only the provider/model identifiers, output length, and usage counters; it
does not print the prompt, model response, API key, password, or session
cookie. A successful result prints
`LIVE_PROVIDER_SMOKE_TEST=PASSED`. A failed result reports a sanitized error
code. This request contacts the configured external provider and may consume
quota or incur charges; verify provider pricing before running it.
