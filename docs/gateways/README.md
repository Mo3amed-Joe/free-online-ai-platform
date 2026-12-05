# Gateways

Gateway software sits between clients and upstream providers. The platform can connect to one as an OpenAI-compatible endpoint.

| Gateway | Declared type | Status |
| --- | --- | --- |
| FreeLLMAPI | `freellmapi` | OpenAI-compatible preset; real service not verified |
| LiteLLM | `litellm` | OpenAI-compatible preset; real service not verified |
| OmniRoute | `omniroute` | OpenAI-compatible preset; real service not verified |
| Bifrost | `bifrost` | OpenAI-compatible preset; real service not verified |
| Other OpenAI-compatible gateways | generic | Same |

There are 13 declarable types in total (gateways and local runtimes). The UI uses distinct colour-coded identity marks for known systems; these are first-party monograms, not official vendor logos or verification badges. The server and UI type list is covered by a consistency test.

## Rules

- Identity is **declared** by you, never inferred. A gateway may not claim `SELF_HOSTED`; only local runtimes may.
- Gateways need an upstream key you supply; the platform stores it encrypted.
- Testing performs a request against the configured endpoint and stores the result. The platform's current PostgreSQL acceptance suite uses a loopback mock; it does not verify the named gateway vendors. Enabling needs a successful check; routing additionally needs that check to be no older than five minutes.
- Models discovered through a gateway keep their own cost class; a gateway does not make a paid model free.
- The platform does not chain gateways or rotate accounts to evade quotas.

## Connect one

Follow [First use → Connect a gateway](../getting-started/first-use.md#3-connect-a-gateway-or-local-runtime). You run the gateway yourself; the platform never installs or starts it.
