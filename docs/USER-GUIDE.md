# User guide — install, connect, route and operate

This is the practical guide for installing and using Free Online AI Platform. It separates what is available today from roadmap items. A name in the directory is not proof of a working integration.

![Installation paths](images/installation-paths.svg)

## 1. Choose how to run the platform

| Path | Availability | What it means |
| --- | --- | --- |
| Terminal + Docker Compose | **Current supported installation path** | Runs PostgreSQL 16, API and web console on one host |
| Windows + PowerShell | **Current script provided** | Uses Docker Desktop with Linux containers; WSL 2 is required by the documented Windows setup |
| Desktop app | **Development shell only** | Electron packaging is configured but installers are unsigned, unpublished and not verified on Windows/macOS/Linux |
| npm global install | **Not available** | The package is not published; do not run `npm install -g free-online-ai-platform` |
| Kubernetes / multi-node cloud | **Not available** | No supported production manifests or HA topology |

### Linux

Prerequisites:
- A supported Linux distribution with Docker Engine and Docker Compose v2.
- Git, OpenSSL and curl.
- A user permitted to access the Docker daemon.

Install:

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
chmod +x scripts/free-ai
./scripts/free-ai doctor
./scripts/free-ai install
./scripts/free-ai url
```

The installer creates a private `.env`, generates database passwords, a one-time owner bootstrap token and the credential-encryption key, then builds and starts the Compose services. It waits for API and web health checks. Open the URL printed by `./scripts/free-ai url` (usually `http://127.0.0.1:<port>`).

### macOS

Prerequisites:
- Docker Desktop for Mac, started with its Linux-container engine.
- Git and a terminal (zsh or bash).

Install:

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
chmod +x scripts/free-ai
./scripts/free-ai doctor
./scripts/free-ai install
./scripts/free-ai url
```

The platform runs in Docker; this is not a native macOS app. Keep Docker Desktop running while you use it.

### Windows

Prerequisites:
- Windows 10/11 with WSL 2 enabled.
- Docker Desktop configured to use Linux containers and WSL integration.
- PowerShell 7 and Git for Windows.

Install from PowerShell:

```powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
.\scripts\free-ai.ps1 doctor
.\scripts\free-ai.ps1 install
.\scripts\free-ai.ps1 url
```

If PowerShell blocks local scripts, use a one-process-only policy change (do not change the machine-wide policy):

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\free-ai.ps1 install
```

The Windows script checks Docker Desktop, Compose, the private `.env` ACL and both service health endpoints. The application services run as Linux containers. The desktop Electron installer is not yet a supported Windows installation route.

### Windows through a WSL 2 Linux shell

Alternatively, install Git and use the Linux commands above inside your WSL distribution. If using Docker Desktop, enable integration for that distribution. Keep the repository inside the WSL Linux filesystem (for example `~/src/free-online-ai-platform`) for better file-system performance.

### From source (developer path)

This is for contributors, not the easiest end-user installation. Requirements: Node.js 22+, pnpm 9.12, Git and a reachable PostgreSQL 16 database.

```bash
pnpm install --frozen-lockfile
pnpm prisma:generate
pnpm prisma:migrate:deploy
pnpm api:build
pnpm web:build
pnpm typecheck
pnpm web:typecheck
pnpm test
```

Set `DATABASE_URL` and the required application secrets using [System installation and configuration](getting-started/system-installation.md). Do not commit `.env` files or provider keys.

## 2. First launch and owner setup

1. Open the web console URL from the installer.
2. Select **Install Free Online AI Platform** while no owner exists.
3. Retrieve the one-time token from the private `.env` file:
   - Linux/macOS/WSL: `grep '^BOOTSTRAP_TOKEN=' .env`
   - Windows PowerShell: `Select-String '^BOOTSTRAP_TOKEN=' .env`
4. Enter the token and workspace name.
5. Save the generated username and one-time password in a password manager. They are not shown again.
6. Sign in and set a new password (minimum 12 characters).
7. After owner bootstrap, remove `BOOTSTRAP_TOKEN` from `.env` and recreate the API service. Keep `SECRETS_MASTER_KEY` backed up securely; losing it makes stored provider credentials unreadable.

Never send API keys, bootstrap tokens, passwords or the master key in chat, screenshots, issue reports or source control.

## 3. Understand the ecosystem before connecting anything

![AI ecosystem connection map](images/ecosystem-connection-map.svg)

| Source type | What it is | Who operates it | Typical example |
| --- | --- | --- | --- |
| Direct provider | Company API that serves models | You own the account and API key | OpenAI, Google, Anthropic |
| Hosted gateway / aggregator | Hosted endpoint that fronts one or more model sources | External service; you supply its account/key | OpenRouter |
| Self-hosted gateway | Router/proxy between this platform and upstream model providers | You operate it and configure upstream credentials | FreeLLMAPI, LiteLLM, Bifrost, OmniRoute |
| Local runtime | Model server running on your own hardware | You install the runtime and download/manage model weights | Ollama, LM Studio, vLLM, SGLang |
| Access platform | A platform that provides model access under its own account/terms | External platform | OpenCode Zen |
| Coding client/agent | A client that consumes model endpoints; not itself necessarily a model provider | You install and configure it separately | Claude Code, Codex CLI, Cline |

**Important distinctions**
- The directory is a discovery catalogue. It does not mean all listed systems can currently be connected.
- A preset fills an endpoint and documentation URL. It does not prove that the vendor works, that a model is free, or that every API feature is compatible.
- A gateway does not make its upstream model free. Cost and quota evidence belong to the actual upstream model/account.
- A local model is self-hosted only when the actual local runtime is correctly identified and declared.
- Current real-database HTTP acceptance tests use a loopback mock upstream. No live third-party inference provider is claimed as verified.

## 4. Connect a provider, gateway or local runtime

1. Sign in with an owner or a role allowed to manage providers.
2. Open **Models → Platform-wide policy**. A platform owner must enable **custom providers**; enable **local models** too if connecting local runtimes.
3. Open **AI Ecosystem** and choose the appropriate category. Use the directory to discover a system, but check its integration status before relying on it.
4. Add a connection:
   - **Display name:** a name you recognize.
   - **System type:** select the exact gateway or local runtime type when available.
   - **Base URL:** the API endpoint, normally including `/v1` for OpenAI-compatible APIs.
   - **API key:** enter the key only in the secure password field. Leave it empty only when the local service does not require a key.
5. Select **Test connection**. A successful test is required before enabling the connection and is considered fresh for five minutes.
6. Load/discover models. Review each model's ID, source, capabilities (where available), cost class and eligibility blockers.
7. Enable only the models you intend to use. Keep any model with unknown or unverified cost disabled for free-only routing.
8. Set operator-declared quota limits if appropriate. These limits are your own policy values; they are not automatically synchronized with a provider's private quota dashboard.
9. Send a low-risk test request and inspect the routing decision and usage record.

Changing an endpoint or replacing a key invalidates the previous health check. Test the connection again before enabling it. Disconnecting removes the stored credential and disables the connection.

### OpenAI-compatible endpoint examples

Use these as endpoint templates only. Confirm the exact URL and key instructions in the upstream vendor's current documentation.

| System | Base URL template |
| --- | --- |
| OpenAI | `https://api.openai.com/v1` |
| Groq | `https://api.groq.com/openai/v1` |
| DeepSeek | `https://api.deepseek.com` |
| OpenRouter | `https://openrouter.ai/api/v1` |
| Mistral | `https://api.mistral.ai/openai/v1` |
| Cerebras | `https://api.cerebras.ai/v1` |
| Fireworks AI | `https://api.fireworks.ai/inference/v1` |
| NVIDIA NIM | `https://integrate.api.nvidia.com/v1` |
| xAI | `https://api.x.ai/v1` |
| Google AI Studio (OpenAI-compatible endpoint) | `https://generativelanguage.googleapis.com/v1beta/openai/` |
| Cloudflare Workers AI | Account-specific URL ending in `/ai/v1` |
| Ollama (from inside Docker) | `http://host.docker.internal:11434/v1` |
| LM Studio (from inside Docker) | `http://host.docker.internal:1234/v1` |
| vLLM (from inside Docker) | `http://host.docker.internal:8000/v1` |
| SGLang (from inside Docker) | `http://host.docker.internal:30000/v1` |

For local services, `localhost` inside a container refers to that container. Use `host.docker.internal` for a service listening on the host where supported, or the appropriate host-gateway address on Linux. Ensure the local server listens on an interface reachable from Docker and is protected by your firewall.

## 5. Models, cost classes and routing

![Model routing lifecycle](images/model-routing-lifecycle.svg)

A connection can expose many models. A model is not automatically enabled just because it was discovered. Review:
- Model ID and display name.
- Provider or gateway that actually serves it.
- Supported operation (text, image, audio, etc.) where implemented and verified.
- Cost class and evidence source/expiry.
- Whether it is enabled and eligible under the current free-only policy.

Unknown cost is not free. A free route must not silently fall back to paid. A request is checked against tenant/project permissions, platform policy, model eligibility, connection health and quota before it is sent. Routing records should distinguish the requested model from the resolved/actual model and upstream source.

The current platform does not provide a complete vendor-native quota synchronization dashboard. Declared limits are local operator policy; measured usage is not the same thing as remaining provider quota.

## 6. Connect a client or use the API

The platform exposes an OpenAI-compatible gateway surface and project-scoped API tokens. See [API guidelines](19-contracts/api-guidelines.md) for exact paths and authentication.

General client setup:
1. Create or select a project.
2. Create a project API token using the authorized project settings/API flow.
3. In your client, set its base URL to the platform API's OpenAI-compatible endpoint as documented by the API guide.
4. Paste the project token into the client's API-key field. Do not use the provider's upstream key in the client.
5. Select a model ID that the project can access.
6. Send a short test prompt and inspect the platform's routing/usage record.

Do not assume Claude Code, Codex CLI or every coding tool is fully compatible merely because `/v1/messages` or `/v1/responses` exists. Tool calls, streaming details and provider-specific features vary; consult the compatibility matrix before connecting a coding client.

## 7. Terminal operations and maintenance

Run commands from the cloned repository directory.

| Action | Linux / macOS / WSL | Windows PowerShell |
| --- | --- | --- |
| Diagnose | `./scripts/free-ai doctor` | `.\scripts\free-ai.ps1 doctor` |
| Start | `./scripts/free-ai start` | `.\scripts\free-ai.ps1 start` |
| Stop safely | `./scripts/free-ai stop` | `.\scripts\free-ai.ps1 stop` |
| Restart API and web | `./scripts/free-ai restart` | `.\scripts\free-ai.ps1 restart` |
| Status | `./scripts/free-ai status` | `.\scripts\free-ai.ps1 status` |
| Follow logs | `./scripts/free-ai logs` | `.\scripts\free-ai.ps1 logs` |
| Validate Compose | `./scripts/free-ai config` | `.\scripts\free-ai config` |
| Backup database | `./scripts/free-ai backup` | `.\scripts\free-ai backup` |
| Print console URL | `./scripts/free-ai url` | `.\scripts\free-ai url` |

`stop` preserves the PostgreSQL volume. Do not use `docker compose down -v` unless you intentionally want to delete database data. Back up both PostgreSQL and the exact `.env` encryption key before upgrades. The update command pulls the currently selected Git ref and rebuilds; do not use it to move a production deployment onto an unreviewed branch.

## 8. Visual identity and icon legend

The product uses a shared cyan → indigo → violet brand accent for navigation, focus and primary actions. Status colours always have text labels:
- Green: healthy / passed / enabled.
- Amber: attention / stale / pending / needs review.
- Red: failed / blocked / disconnected.
- Cyan: informational / active route / neutral system indicator.
- Grey: unknown, not tested or not classified.

Provider and connector marks identify a system or connector category; they are not a verification badge. A logo/monogram never means that the vendor has been tested. Verification is shown separately as **Directory only**, **Preset**, **Mock tested**, or **Real service verified**. Do not interpret a colour, logo or icon as a free-tier claim.

## 9. Current limitations users should know

- The 180-entry directory is not 180 working integrations.
- 19 OpenAI-compatible presets exist; preset presence does not establish compatibility or free pricing.
- Native Anthropic, Gemini, Cohere and Bedrock adapters have mock-based coverage only; no real account/provider verification is claimed.
- Coding-agent discovery is not the same as running coding-agent tasks. Full coding-agent execution and approval controls are incomplete.
- MCP registry/client foundations exist, but a complete user-facing MCP management console and per-call approval flow are not complete.
- Image operation support is limited and mock-tested; audio/transcription/video are not built.
- Desktop installers are not signed, published or tested on all operating systems.
- Docker Compose single-host is the current deployment path; Kubernetes, HA, failover and multi-node production deployment are not supported.

## 10. Help and troubleshooting

- Start with [Release status](STATUS.md).
- Review [system installation](getting-started/system-installation.md), [system installation and configuration](getting-started/system-installation.md), [provider presets](integrations/PROVIDER-PRESETS.md) and [release status](overview/status.md).
- Include platform version, OS, command, sanitized error and relevant service logs in a bug report. Redact tokens, API keys, passwords, database URLs and private hostnames.

---

**Related pages:** [System installation](getting-started/system-installation.md) · [Provider presets](integrations/PROVIDER-PRESETS.md) · [Gateway integrations](integrations/AI-GATEWAY-COMPATIBILITY.md) · [Security](../SECURITY.md) · [Release status](STATUS.md)
