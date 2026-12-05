<p align="center"><img src="../assets/brand/logo-horizontal-dark.svg" alt="Free Online AI Platform" width="420"></p>

# Documentation

Everything here describes what exists in this repository today. Each page marks what is **implemented**, **partial**, **planned**, or **needs external credentials or software**. Nothing is claimed as supported only because a name appears in the directory.

| Start here | |
| --- | --- |
| [User guide (English)](USER-GUIDE.md) · [دليل المستخدم (العربية)](USER-GUIDE.ar.md) | Install, connect sources, use models and operate the platform |\n| [What it is and current status](overview/status.md) | Honest feature matrix |
| [Installation](installation/README.md) | Docker (terminal), desktop shell, from source |
| [Configuration](configuration/README.md) | Environment variables and secrets |
| [First use](getting-started/first-use.md) | Create the owner, connect a system, test, enable |

| Guides | |
| --- | --- |
| [Architecture](architecture/README.md) | Components, data flow, diagrams |
| [Free-first routing](architecture/routing.md) | How requests are checked and recorded |
| [Provider directory](providers/catalog.md) · [Providers](providers/README.md) | 180-entry inventory and what "connected" means |
| [Gateways](gateways/README.md) | FreeLLMAPI, LiteLLM, OmniRoute, Bifrost and other OpenAI-compatible gateways |
| [Local models](local-models/README.md) | Ollama, LM Studio, vLLM and others; detection |
| [Coding agents](coding-agents/README.md) | Detection only today |
| [Media](media/README.md) · [MCP](mcp/README.md) | Not built; planned |
| [Security](security/README.md) | Tenants, keys, sessions, audit, sandbox |
| [API](api/README.md) | Routes and conventions |
| [Deployment](deployment/README.md) | Docker Compose and what is not supported |
| [Release and update](deployment/release-and-update.md) | Release pipeline, signing and update gaps |
| [Troubleshooting](troubleshooting/README.md) | Common errors and fixes |
| [Development](development/README.md) · [Contributing](contributing/README.md) | Build, test, acceptance runs |
| [Brand and design system](branding/README.md) | Logo, colours, provider marks, tokens, components |

## Status legend

| Label | Meaning |
| --- | --- |
| **Implemented** | Code exists and is covered by the tests named on the page |
| **Partial** | Works for a subset; the page says which |
| **Planned** | Decided, not built. The UI shows no control for it |
| **Needs credentials** | You must supply your own provider key or account |
| **Needs local software** | You must install and run it yourself; the platform never installs or starts it |
| **May cost money** | Paid accounts or resources; never part of the free route |
