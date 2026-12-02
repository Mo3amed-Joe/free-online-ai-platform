# Bifrost Gateway Integration

Status: **Initial local OpenAI-compatible connection preset added.** This connector uses the generic Free AI provider adapter. It does not expose Bifrost's administration API, native Anthropic/Google surfaces, streaming, MCP or agent gateway operations.

Official references:
- [Bifrost GitHub](https://github.com/maximhq/bifrost)
- [Bifrost quick start](https://github.com/maximhq/bifrost#quick-start)
- [Bifrost provider configuration](https://github.com/maximhq/bifrost/blob/dev/docs/quickstart/gateway/provider-configuration.mdx)

## 1. Connection profile

- Provider key: `bifrost-local`
- Connector type: `LOCAL_OPENAI_COMPATIBLE`
- Base URL from the Free AI API container: `http://host.docker.internal:8080/v1`
- Default Bifrost port: `8080`
- Authentication: use a Bifrost virtual key where authentication is enabled; never use an admin/setup token as a general inference credential.
- Provider process billing classification: `SELF_HOSTED`
- Upstream model classification: `UNKNOWN` until independently verified.

Bifrost's OpenAI-compatible chat endpoint uses `/v1/chat/completions` and model identifiers such as `openai/gpt-4o-mini`. Configure the base URL to the API prefix, not the dashboard or administrative API.

## 2. Credential and privilege model

- The user operates their own Bifrost instance and owns all upstream provider keys.
- Free AI stores only the Bifrost inference/virtual key in its encrypted Secret Vault.
- Keep Bifrost's setup token, admin session, provider management API and encryption key separate from the inference credential.
- Bind the dashboard and API to a private interface; do not expose port 8080 publicly without TLS, authentication and network policy.
- Pin a tested release/container digest and persist the Bifrost app-data volume.

## 3. Free-only policy

Running Bifrost locally does not make upstream inference free. Each model must have its own billing classification, official evidence, privacy approval, quota semantics and commercial-use status in Free AI.

- Unknown, paid and trial models remain blocked by Free-Only policy.
- Limited models remain blocked until Free AI can enforce and reconcile their limits.
- Do not classify an upstream paid model as SELF_HOSTED merely because the gateway runs locally.
- Bifrost's model namespace (provider/model) is preserved as returned by model discovery.
- Bifrost's internal fallback/load-balancing configuration is not proof that all possible routes are eligible under Free AI's policy.

## 4. Supported surface in this connector slice

- Generic OpenAI-compatible model discovery.
- Chat/structured-output and embeddings where supported by the configured Bifrost deployment and Free AI's current adapter.
- Selected response headers are preserved only when Bifrost emits compatible route-evidence headers.

Not yet supported through this connector: streaming, Bifrost administration, native Anthropic/Google APIs, images/audio/video, MCP, A2A and native Bifrost usage synchronization. Bifrost may support these features itself; that does not mean Free AI's adapter exposes them.

## 5. Usage and production gates

Free AI records one logical request in its ProviderUsage ledger. If the Bifrost response does not provide authoritative upstream route attribution, the upstream identity remains unavailable; never infer it from the requested alias. Any future usage reconciliation must deduplicate the same request across both systems.

Before production eligibility:
1. Test against an operator-owned, pinned Bifrost version.
2. Verify the inference virtual key is scoped to approved model deployments and cannot access management endpoints.
3. Test model discovery, chat, embeddings, authentication, timeouts, rate limits and malformed responses.
4. Run SSRF, DNS rebinding, private-network, redirect and credential-redaction tests.
5. Verify each upstream model's pricing, privacy, quota and commercial terms.
6. Run a user-authorized live smoke test and reconcile usage.
7. Document encrypted config storage, app-data backup/restore, encryption-key recovery and upgrade rollback.

The preset is a connection shortcut, not an installation of Bifrost and not a guarantee of free quota.
