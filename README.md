<p align="center">
  <img src="docs/assets/brand/repository-banner.svg" alt="Free Online AI Platform — one control plane for connected AI providers, gateways and local runtimes" width="100%">
</p>

<h1 align="center">Free Online AI Platform</h1>

<p align="center"><strong>One self-hosted control plane for connecting AI APIs, model gateways and local runtimes — with policy-aware model selection and a unified workspace.</strong></p>

<p align="center">
  <a href="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml"><img src="https://github.com/online-life/free-online-ai-platform/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache--2.0-blue.svg" alt="Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22 or newer">
  <img src="https://img.shields.io/badge/Release-Pre--release-orange" alt="Pre-release">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#connect-ai-sources">Connect AI sources</a> ·
  <a href="#command-reference">Commands</a> ·
  <a href="#how-it-works">How it works</a>
</p>

> **PRE-RELEASE — NOT PRODUCTION-CERTIFIED.** A self-hosted API, web console, PostgreSQL persistence, a provider gateway with separate FREE and PAID sections and an npm-managed CLI exist. The npm package is not yet published, desktop installers are not certified, and live vendor inference has not been verified. See [Limits](#limits) before relying on it.

<p align="center">
  <img src="https://img.shields.io/badge/Install-npm%20only-cb3837?logo=npm&logoColor=white" alt="npm only">
  <img src="https://img.shields.io/badge/Docker-not%20used-lightgrey" alt="No Docker">
  <img src="https://img.shields.io/badge/Self--hosted-PostgreSQL-336791?logo=postgresql&logoColor=white" alt="Self-hosted with PostgreSQL">
  <img src="https://img.shields.io/badge/API-OpenAI%20%2F%20Anthropic%20compatible-7f8cff" alt="OpenAI and Anthropic compatible API">
</p>

<p align="center">
  <img src="docs/assets/brand/provider-presets.svg" alt="Provider connection presets included in the platform" width="92%">
</p>

## What this platform does

Connect AI services you already have — direct provider APIs, hosted gateways, self-hosted gateways and local model runtimes — then manage their credentials, models, projects and routing policies from one place.

- **One integration workspace:** organize provider connections, gateway endpoints and local runtimes.
- **Model-aware routing:** evaluate model eligibility and route according to configured policy.
- **Two separate sections:** a 100% free section (default) and an opt-in paid section. Paid, trial and unknown-cost offers are never treated as free, and a free request never falls back to a paid model.
- **Credential protection:** provider secrets are stored server-side using the platform's encryption facilities.
- **Governed execution foundations:** project, permission and approval controls are part of the platform design.
- **Self-hosted operation:** installed and managed with one npm CLI (`free-ai`); PostgreSQL is the only external dependency.

A provider preset or directory entry is not proof of a completed integration, a working credential, live model access or a free quota. Verify each connection and the provider's current terms.

## How it works

**Request path.** Every AI call goes through one gateway; nothing talks to a provider directly (agents included).

1. A user, a workflow step or an agent submits a request to a project (`POST /api/v1/projects/{projectId}/ai/execute`).
2. The **model selector** filters the registered models by required capability (chat, structured output, embeddings…), context window and privacy approval, then ranks them with weighted quality, reliability, latency and cost scores (modes: best quality, best speed, lowest cost, balanced).
3. The **gateway** re-checks the chosen model before any network call: provider active and healthy, model enabled and privacy-approved, capability and output-limit match, and the **tier rule** — every request names a tier (`FREE` by default). `FREE` runs `SELF_HOSTED`, `FREE` with a `VERIFIED_FREE` status, or a verified limited-free model that has a quota policy (see Token accounting). `PAID` runs only `PAY_PER_TOKEN` models classified `PAID` with known prices. Trial, credit, subscription and unknown-cost models are blocked in both tiers.
4. The provider's API key is decrypted server-side only for that call, the request is sent through the matching adapter, and the outcome is recorded.
5. On a retryable failure the router excludes that model and tries the next best one, up to the request's `maxFallbacks`; the response lists the selection and fallback reasons.

**Projects.** A project is a workspace inside a tenant, identified by a unique project key and ID, with its own members and roles, tasks, requirements, files, context entries, comments and workflows. Isolation is enforced by PostgreSQL row-level security: each request opens a transaction that sets the tenant, project and user, and rows outside that scope are invisible even to a buggy query. Provider usage, workflow runs and agent memory are all recorded per project.

**Projects versus agents.** Projects hold the work. **Agents** are reusable, versioned definitions owned by the tenant (key, system instructions, capabilities such as planning, coding, research, writing and analysis, quality evaluations). Agents are not projects and have no access to a project until a workflow in that project runs them. Selection picks the active agent with the required capabilities and the best quality score. An agent's memory is stored per project, so what it learns in one project is not visible in another. Workflows chain agent steps, with approvals, pause/resume and leases so a run is owned by one worker at a time. Today agent steps are model-only: tool use is rejected until scoped tool grants and the isolated runtime bridge exist.

**Local execution.** Optional paired runtime devices (Linux only) run approved workspace operations and sandboxed processes for a project that explicitly grants the device access.

**Provider keys.** You add a provider connection (endpoint plus your own API key) in the web console. The key is encrypted with AES-256-GCM under `SECRETS_MASTER_KEY` and stored server-side; it is not placed in configuration files and is decrypted server-side only for the upstream call. Keep a backup of the master key: without it stored keys cannot be decrypted.

**Token accounting.** Each gateway call records the provider's reported input and output tokens, duration, status, error code and routing metadata against the project (and task, if any) in `provider_usage`. Usage is viewable per provider. For free providers, the quota that actually limits you is the one your provider account has: the platform does not mint or pool free capacity. **Free quota.** A limited-free model (`FREE_LIMITED` / `VERIFIED_LIMITED`) can be enabled only when its definition carries a `quota` with positive integer limits (`requestsPerMinute`, `requestsPerDay`, `requestsPerMonth`, `tokensPerDay`, `tokensPerMonth`) copied from the provider's documentation. Before each call the gateway counts the model's recorded calls in the minute, UTC-day and UTC-month windows (failed calls included; calls without token numbers are charged at the request's estimate) plus calls still in flight, and refuses with `FREE_QUOTA_EXCEEDED` instead of calling the provider; the router then falls back to another eligible free model. The count is per tenant and model, not per user, key or agent, and in-flight tracking assumes one API process. The provider's own account limit still applies and may be stricter; the platform does not mint or pool free capacity.

## See how the platform fits together

### AI provider and gateway connections

<p align="center"><img src="docs/images/ecosystem-connection-map.svg" alt="Direct AI providers, hosted gateways, self-hosted gateways and local runtimes connect to the platform" width="100%"></p>

### Provider, connector and model identity

<p align="center"><img src="docs/images/provider-icon-system.svg" alt="Colour-coded provider marks and separate connector and verification states" width="100%"></p>

Provider marks are first-party visual identifiers, not official vendor logos. Connector type, connection verification, model availability and pricing eligibility are separate states. A green or coloured provider mark must never be interpreted as proof that a connection is verified or free.

### Model routing lifecycle

<p align="center"><img src="docs/images/model-routing-lifecycle.svg" alt="Model routing lifecycle from request and policy checks to provider selection and recorded outcome" width="100%"></p>

## Quick start

Requirements (Linux, macOS and Windows): **Node.js 22+**, **npm**, and a **PostgreSQL** server you control (local or remote). The CLI never installs PostgreSQL, never downloads AI models.

```bash
npm install --global free-online-ai-platform   # not published yet; see "Current status"
free-ai install --admin-database-url "postgresql://admin:PASSWORD@127.0.0.1:5432/free_ai_platform"
free-ai start
free-ai url                                      # open the web console
free-ai config get BOOTSTRAP_TOKEN --reveal      # one-time first-owner setup token
```

`install` uses the admin URL once (it is not stored) to create a restricted `freeai_app` role, applies database migrations and writes a private configuration file with generated secrets. If you already have a restricted role, pass `--database-url` instead. The application refuses to run as a PostgreSQL superuser or `BYPASSRLS` role because that would disable tenant isolation.

After first-owner setup, remove nothing from the database; keep a secure copy of `SECRETS_MASTER_KEY` (`free-ai config get SECRETS_MASTER_KEY --reveal`), because encrypted provider keys cannot be recovered without it. Never commit configuration files, API keys, passwords or tokens.

### From source

```bash
pnpm install --frozen-lockfile
pnpm cli:build
node packages/cli/bin/free-ai.js install --admin-database-url "postgresql://..."
node packages/cli/bin/free-ai.js start
```

## Connect AI sources

The platform distinguishes several source types because they have different connection and operational requirements.

| Source type | What you provide | Examples |
| --- | --- | --- |
| Direct provider API | Provider API key and documented API endpoint | OpenAI, Anthropic, Google AI, Groq, Mistral |
| Hosted AI gateway | Gateway API key and base URL | OpenRouter and compatible gateway services |
| Self-hosted gateway | Your gateway URL, credentials and network access | LiteLLM, Bifrost, OmniRoute |
| Local model runtime | Local endpoint and model identifier | Ollama, LM Studio, vLLM, SGLang |
| Access platform / catalog | Platform-specific connection details, where supported | Provider directories and model catalogs |

### Connection workflow

1. Open the AI Ecosystem or provider-connection area in the web console.
2. Select the source type; do not choose a connector solely because its name appears in a catalog.
3. Enter the provider's documented base URL, API key and any required account or region metadata.
4. Save the connection and run the available connection test.
5. Discover models and inspect each model's availability, capabilities and cost classification.
6. Select eligible models for a project or routing policy.
7. Send a controlled test request and inspect the recorded outcome.

Run `free-ai doctor` if a connection cannot be created.

### Provider and connector identity

The visual system uses distinct colours and compact monograms to help users scan provider cards and model lists. The platform must show these concepts independently:

- **Provider:** who operates the upstream model/API.
- **Connector:** how the platform communicates with it (native adapter, OpenAI-compatible endpoint, gateway or local runtime).
- **Integration state:** configured, untested, verified, degraded or disconnected.
- **Model state:** discovered, available, unavailable or unknown.
- **Cost class:** verified free, limited free, trial, paid, self-hosted or unknown.

A discovered model is not necessarily callable. A successful health check is not the same as a successful authenticated inference request. Provider quotas, pricing, regions and terms can change.

## Command reference

| Command | Purpose |
| --- | --- |
| `free-ai install` | Configure, create the restricted DB role, migrate (`--admin-database-url`, `--database-url`, `--api-port`, `--web-port`) |
| `free-ai start` / `stop` / `restart` | Run API and web under a supervisor that restarts crashed services |
| `free-ai status` | Supervisor, API and web health (non-zero exit when unhealthy) |
| `free-ai update` | Update from npm with a verified pre-update backup and automatic rollback of the application files (`--check`, `--no-backup`) |
| `free-ai rollback` | Reinstall the version recorded before the last update |
| `free-ai doctor` | Check Node/npm, database role safety, tools, configuration and available updates |
| `free-ai logs [api\|web]` | Show or follow service logs (`--lines N`, `--follow`) |
| `free-ai config` | `show`, `get KEY [--reveal]`, `set KEY VALUE`, `path` |
| `free-ai backup` / `restore` | Verified PostgreSQL backup / restore into a new empty database (needs `pg_dump`, `pg_restore`, `psql`) |
| `free-ai uninstall` | Remove the npm package; `--purge` also deletes local configuration, keys and logs. The database is never dropped |

Local data lives in `%LOCALAPPDATA%\FreeAI` (Windows), `~/Library/Application Support/FreeAI` (macOS) or `~/.local/share/free-ai` (Linux); override with `FREE_AI_HOME`. Updates replace only the npm package, so configuration, provider keys and project data are preserved.

Backups and restores need a dedicated PostgreSQL role with `BYPASSRLS` (tenant tables use forced row-level security): `free-ai config set BACKUP_DATABASE_URL <url>`. Database migrations are forward-only; `rollback` reverts application files, not the schema, which is why `update` takes a backup first.

## Screenshots and visual assets

Captured from the real web build (public pages only, no account, no secrets):

<p align="center">
  <img src="docs/assets/screenshots/public-home.png" alt="Public home page of the web console" width="48%">
  <img src="docs/assets/screenshots/public-providers.png" alt="Provider directory with generated provider marks" width="48%">
</p>

Provider logos come from the MIT-licensed npm package `@lobehub/icons-static-svg` (see `apps/web/assets/providers/NOTICE.txt`). Every name and logo is a trademark of its owner and is shown only to identify a service the platform can connect to; no affiliation, partnership or endorsement is implied. Providers without an official logo in that package (for example LiteLLM, Bifrost, Portkey, RunPod) show a generated initials tile instead. Signed-in pages (dashboard, approvals, catalog) have not been captured yet because that needs a running API and database.

## Status at a glance

| Area | State |
| --- | --- |
| API, web console, PostgreSQL with forced row-level security | Implemented; migrations 0000-0017 applied on a real PostgreSQL 16 |
| `free-ai` npm CLI (install, run, update, rollback, remote commands) | Implemented; clean install from a local tarball verified. Registry publish not verified |
| Provider gateway, FREE and PAID kept separate, ~42 presets, real streaming | Implemented; no live call to an external provider has been verified |
| Skills, roles, plugins, approval gate, orchestrator | Implemented and tested with ad-hoc scripts (not committed) |
| Linux runtime (Bubblewrap sandbox, gated jobs) | Exercised on a real Linux host against a mock API |
| Agents requesting runtime jobs | Through `POST /api/v1/projects/{id}/agents/{agentId}/jobs` only |
| Agents using tools inside workflows | An AGENT step whose agent declares tools (`file.read`, `file.write`, `file.delete`, `command.run`) runs a loop of up to 3 turns: the model proposes up to 5 jobs, each is checked against the step role and submitted through the approval gate, finished job results are fed back to the model as untrusted data, and the loop ends when the model asks for no more work. Status: `COMPLETED`, `AWAITING_APPROVAL` (loop stops; replay the saved request after you approve), `JOBS_PENDING` (job not finished within `jobTimeoutMs`, default 60s) or `MAX_TURNS`. Step config needs `roleKey`, `deviceId`, `workspaceId`. Unit-tested with mocks only; never run end to end |
| Windows / macOS desktop and runtime | **Not verified** |
| Automated test suite | **Removed by the owner**; regression risk is documented |

## Paid API section

Paid models (Anthropic via the native Messages API, OpenAI via the native Responses API, or any OpenAI-compatible paid endpoint such as DeepSeek) are **off by default** and kept apart from the free section.

1. Add the provider with its own API key (preset **Anthropic** or **OpenAI**; billing `PAY_PER_TOKEN`, free-tier status `PAID`) and add its models with their **input and output price per million tokens**. A paid model cannot be enabled without both prices.
2. In **Models → Platform-wide policy**, enable paid models, set a **monthly cost limit (USD)** and tick **Authorize paid spending**. Authorization is refused without a positive limit.
3. Send requests with `"tier": "PAID"` and an explicit `max_tokens`. Before each call the gateway reserves the worst-case cost (prompt size plus the full output allowance) and refuses the call if month-to-date spend plus in-flight reservations would pass the limit.
4. The actual cost (provider-reported tokens × your prices) is stored per request in `provider_usage.cost`; if a provider omits token counts the worst case is recorded and flagged as an estimate.

Limits: prices are entered by you and not fetched; streaming and tool use are not supported on the native adapters; in-flight reservations are tracked in memory (single API process).

## Use the platform from other tools (OpenAI / Anthropic compatible)

Tools that speak the OpenAI or Anthropic chat protocol can use the platform as their model endpoint, so routing, free-quota enforcement and fallback happen in one place.

1. Create a project API key in the web console (project page, **API keys** panel), or with `POST /api/v1/projects/{projectId}/api-keys` with `{"name": "my tool"}` (optional `expiresInDays`, 1–365). The key (`fai_…`) is returned **once**; only its hash is stored. List with `GET`, revoke with `DELETE /api/v1/projects/{projectId}/api-keys/{id}`. At most 20 active keys per project.
2. Point the tool at the API origin and send the key as `Authorization: Bearer <key>` or `x-api-key`:
   - OpenAI style: `POST /v1/chat/completions`, `GET /v1/models`.
   - Anthropic style: `POST /v1/messages` (`max_tokens` required).
3. `model` is `auto` (the router picks an eligible FREE model, with up to two fallbacks) or `provider/model` to pin one. Any other name is treated as `auto`.

Every call is checked again against the key owner's permission and project role, runs in the project's scope, and is recorded in `provider_usage` like any other call. Requests run in the FREE tier only.

**OpenAI Responses API.** `POST /v1/responses` (the endpoint Codex uses) accepts the conversation as `input` items (`message`, `function_call`, `function_call_output`) with `instructions`, function `tools` and `tool_choice`. It is stateless: the client must resend the whole conversation, and `store`, `include`, `reasoning` and `parallel_tool_calls` are accepted but have no effect. Unknown parameters are rejected with the parameter's name.

**Tool calling.** Function/tool calling passes through for OpenAI-compatible providers (including local OpenAI-compatible servers): `tools`, `tool_choice`, assistant `tool_calls` and `tool` results in the OpenAI format, and `tools`, `tool_choice`, `tool_use` and `tool_result` blocks in the Anthropic format. A request that uses tools is routed only to models whose capabilities include `TOOL_CALLING`, which you set per model after checking the provider's documentation; the platform never assumes a model supports tools. The Anthropic and OpenAI Responses native (paid) adapters do not support tools and refuse such requests.

**Streaming.** `stream: true` is a real stream on all three endpoints for OpenAI-compatible providers: text and tool-call fragments are forwarded as the model produces them. Details that matter:

- The request to the provider carries `stream_options.include_usage`; a provider that rejects that option will fail streamed calls (non-streamed calls are unaffected).
- A fallback to another model happens only before the provider accepts the request. After the first byte, a failure is reported as an error event inside the stream.
- Silence from the provider is cut off by the connection's idle timeout (15 s for free providers); the whole stream is capped at 10 minutes.
- Closing the client connection cancels the upstream call; it is recorded as a cancelled call and its reservations are released.
- Anthropic-format tool calls are sent as one complete block at the end of the answer, never as broken partial JSON.
- Providers whose adapter has no native streaming (the native Anthropic and OpenAI Responses adapters) still answer streamed requests: the completed answer is replayed as events.

**What is not supported yet** (requests that use it get a clear `400 unsupported_feature`, never a silent drop): images and other non-text content, built-in Anthropic or OpenAI tools (web search, bash, computer use), `n > 1`, `response_format`, stop sequences, extended thinking, Responses-API features beyond text and function tools (`previous_response_id`, reasoning items, structured output, built-in tools) and Anthropic token counting.  Coding agents such as Claude Code, Codex and OpenCode have not been run against this endpoint; whether they work depends on the models you enable and on features of theirs not listed here.

## Limits

- **Release:** pre-release; no production certification or stable release.
- **npm CLI:** implemented in `packages/cli`, not yet published or verified on clean Linux, macOS and Windows machines.
- **Desktop:** packaging targets exist, but the first-run flow cannot provision a database and installers are unsigned.
- **Providers:** native Anthropic and OpenAI Responses adapters exist but have not been verified against the live vendor APIs; other presets use the generic OpenAI-compatible adapter. Streaming and tools are not supported.
- **Quotas:** the free quota is enforced per tenant and model only, from limits you enter; there is no per-user, per-key or per-agent ledger (the limits are entered in the model form of the Providers page; the counter logic was exercised only against an in-memory stand-in for the database, not live PostgreSQL; see Token accounting).
- **Projects:** no chat workspace and no automatic language or framework detection yet; projects are created and described by you.
- **Agents:** model-only steps; no tool grants and no autonomous multi-agent workforce yet.
- **Runtime:** Linux only. Windows and macOS do not run the sandboxed execution runtime.
- **Tests:** the owner removed all automated tests, so regressions are not caught automatically.
- **High availability:** no multi-node or failover support.

## Documentation

- [Security policy](SECURITY.md)
- [Privacy policy](PRIVACY.md)

## Skills, roles, plugins and approvals

Every agent has one or more **roles**; every role is a set of **skills**; every skill lists **governed actions** from a fixed catalog (`apps/api/src/modules/catalog/action-catalog.ts`). Risk is defined only there and cannot be lowered by custom skills or plugins.

| Risk | Meaning | Rule |
| --- | --- | --- |
| `READ`, `WRITE_REVERSIBLE` | Read, or write inside the project | Allowed when the role holds the action |
| `EXTERNAL`, `IRREVERSIBLE` | Commands, pushes, installs, paid calls, deletes, migrations, deployments | Always need a recorded, single-use, 24-hour user approval bound to the exact action and payload |
| `FORBIDDEN` | Reading plain secrets, disabling audit or policy, leaving the sandbox | Never executable |

Built in: 9 roles (orchestrator, planner, developer, reviewer, security-auditor, infrastructure-engineer, release-manager, documentation-writer, and the reserved `operator`, which is the signed-in user acting directly and can never be given to an agent) and 13 skills covering development, orchestration, infrastructure, security and documentation.

- **Custom skills/roles and plugins** are JSON. Plugins are declarative bundles only (no code is stored or run), keys must start with the plugin key, they install **disabled**, and enabling asks for confirmation and lists the actions that will need approval.
- **Agents** must declare roles; their tools may not exceed what those roles grant.
- **Terminal:** `free-ai login`, `skills|roles|plugins|agents list/add/enable/...`, `approvals list|approve|reject`, `plan <projectId> "<goal>"`. `approve` works only in an interactive terminal. `update`, `rollback` and `uninstall` ask first (or need `--yes`).
- **Web console / desktop app:** the Agents page shows the catalog and installs plugins; each project shows its pending approvals and a "plan from one goal" box. The desktop app asks for approval in a native dialog before installing.
- **Orchestrator:** one goal becomes a plan from a free model through the gateway, validated strictly (unknown roles, actions outside a role, cycles and bad references reject the whole plan), then tasks. It executes nothing.

Execution: the Linux Runtime (`services/ai-runtime`, Bubblewrap sandbox, unprivileged) is now gated. Runtime jobs that write files, delete files or run commands no longer trust an `approved` flag from the request: the API asks the gate, answers `202 APPROVAL_REQUIRED` with an approval id, and queues the job only when you repeat the same request after approving it (single use). Limits: the existing workflow executor still refuses agents that declare tools, so agents do not yet run jobs themselves; windows and macOS have no native Runtime. Approving through the API needs a signed-in session with `execution.approve`; the terminal's interactive-only rule is a CLI safeguard, not an API restriction.

**Agents asking for runtime work.** `POST /api/v1/projects/{projectId}/agents/{agentId}/jobs` with `{ "roleKey": "...", "job": { ... } }` queues a workspace job on behalf of an ACTIVE, evaluated agent. The agent must hold `roleKey`, and the gate checks that role (not `operator`) against `file.read`, `file.write`, `file.delete` or `command.run`; delete/command still need a recorded single-use user approval. Agents cannot request other job kinds. Limit: the workflow executor does not yet call this route by itself; an agent's request comes through the API or UI.

## License

Licensed under the [Apache License, Version 2.0](LICENSE). Copyright 2026 Mr. Joe. The license permits use, modification and redistribution subject to its terms and required notices; it does not grant rights to project trademarks or imply endorsement. See [NOTICE](NOTICE).
