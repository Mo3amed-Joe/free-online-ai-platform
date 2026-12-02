# LiteLLM Gateway Integration

Status: **Initial local OpenAI-compatible connection preset added.** The adapter reuses the existing provider registry, Secret Vault, model-level execution policy and usage recorder. Native LiteLLM admin APIs, MCP gateway, A2A, streaming and Responses/Messages protocol support are not included in this connector slice.

Official references:
- [LiteLLM Docker quickstart](https://docs.litellm.ai/docs/proxy/docker_quick_start)
- [LiteLLM gateway overview](https://docs.litellm.ai/docs/simple_proxy)
- [LiteLLM model listing and filtering](https://docs.litellm.ai/docs/proxy/call_hooks)

## 1. Connection profile

The local preset uses:

- Provider key: `litellm-local`
- Connector type: `LOCAL_OPENAI_COMPATIBLE`
- Base URL from the Free AI API container: `http://host.docker.internal:4000/v1`
- Default LiteLLM proxy port: `4000`
- Authentication: Bearer key; prefer a scoped LiteLLM virtual key
- Billing classification of the gateway process: `SELF_HOSTED`
- Default upstream model classification: `UNKNOWN`

The repository's Compose API service maps `host.docker.internal` to the Docker host gateway. If LiteLLM is on another machine or network, configure a separately reviewed endpoint and allowlist; do not weaken local endpoint or SSRF checks.

## 2. Credential and privilege model

- The user operates their own LiteLLM instance and owns its upstream provider keys.
- Free AI stores only the LiteLLM client/virtual key in its encrypted Secret Vault.
- Prefer a virtual key scoped to the model deployments the project may use.
- Do not use the LiteLLM master key as a general application credential. The master key can authorize management operations.
- LiteLLM's salt key protects provider credentials stored by LiteLLM; it is not the key Free AI should store.
- LiteLLM documents that database-backed budgets and virtual-key spend enforcement require its database. Do not assume a configured budget is enforced in a no-database deployment.

## 3. Free-only policy

A local LiteLLM gateway does not make its upstream models free. Each model must be explicitly configured in Free AI with its own verified billing class, quota evidence, privacy approval and commercial-use status.

- Unknown, paid and trial models remain blocked by Free-Only policy.
- Limited models remain blocked until Free AI can enforce and reconcile their limits.
- Do not mark a remote paid model as `SELF_HOSTED` merely because LiteLLM itself runs locally.
- The current connector uses standard model discovery and chat/embeddings operations only.
- LiteLLM router aliases and auto-router groups are treated as model aliases, not proof that all possible upstream routes satisfy Free AI policy.

## 4. Usage attribution

Free AI records one logical request in its own ProviderUsage ledger. If the upstream LiteLLM response does not provide authoritative route attribution in the supported response headers, actual upstream model identity remains unavailable; never infer it from the requested alias.

A later dedicated LiteLLM management/usage adapter may reconcile LiteLLM spend and request metadata, but must avoid double counting the same logical generation in Free AI and the gateway.

## 5. Production gates

Before calling the connector production-eligible:
1. Test connection and model discovery against the operator's pinned LiteLLM release.
2. Verify the virtual key's model scope and ensure admin endpoints are not exposed through the inference connector.
3. Verify timeout, cancellation, rate-limit and malformed response handling.
4. Run SSRF, private-network, DNS-rebinding, redirect and credential-redaction tests.
5. Verify model-level billing, privacy, data retention and upstream provider terms.
6. Run a user-authorized live smoke test and reconcile usage.
7. Document LiteLLM database backups, master/salt key recovery and upgrade pinning.

The preset is a connection shortcut, not a deployment or installation of LiteLLM and not a guarantee of free quota.
