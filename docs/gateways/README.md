# Gateways

Gateway software sits between clients and upstream providers. The platform can connect to one as an OpenAI-compatible endpoint.

| Gateway | Declared type | Status |
| --- | --- | --- |
| FreeLLMAPI | `freellmapi` | Connection supported; **never run against a real instance** |
| LiteLLM | `litellm` | Same |
| OmniRoute | `omniroute` | Same |
| Bifrost | `bifrost` | Same |
| Other OpenAI-compatible gateways | generic | Same |

There are 13 declarable types in total (gateways and local runtimes). The server and the UI keep the list in step; a test checks it.

## Rules

- Identity is **declared** by you, never inferred. A gateway may not claim `SELF_HOSTED`; only local runtimes may.
- Gateways need an upstream key you supply; the platform stores it encrypted.
- Testing performs a real request and stores the result. Enabling needs a successful check; routing additionally needs that check to be no older than five minutes.
- Models discovered through a gateway keep their own cost class; a gateway does not make a paid model free.
- The platform does not chain gateways or rotate accounts to evade quotas.

## Connect one

Follow [First use → Connect a gateway](../getting-started/first-use.md#3-connect-a-gateway-or-local-runtime). You run the gateway yourself; the platform never installs or starts it.
