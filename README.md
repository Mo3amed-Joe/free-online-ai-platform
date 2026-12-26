<p align="center">
  <img src="docs/assets/brand/repository-banner.svg" alt="Free Online AI Platform: one self-hosted gateway for free and paid AI models" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Mohamed-Joe/free-online-ai-platform/actions/workflows/ci.yml"><img src="https://github.com/Mohamed-Joe/free-online-ai-platform/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/license-Apache--2.0-blue" alt="Apache 2.0">
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22+">
  <img src="https://img.shields.io/badge/install-npm%20only-cb3837?logo=npm&logoColor=white" alt="npm only">
  <img src="https://img.shields.io/badge/Docker-not%20used-lightgrey" alt="No Docker">
  <img src="https://img.shields.io/badge/status-pre--release-orange" alt="Pre-release">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#providers">Providers</a> ·
  <a href="#governed-agents">Governed agents</a> ·
  <a href="#use-it-from-other-tools">Use from other tools</a> ·
  <a href="#cli">CLI</a> ·
  <a href="#status">Status</a>
</p>

> **Pre-release.** The npm package is not published yet, no call to a live provider has been verified, and the desktop installers are not certified. [Status](#status) lists what is verified and what is not.

<a name="what-it-is"></a>

## <picture><img src="assets/icons/section-sparkles.svg" width="22" height="22" align="absmiddle" alt=""></picture> What it is

A self-hosted platform that sits between your projects and AI models. Every request goes through one gateway that picks an eligible model, enforces the free/paid rule and records usage. Agents act only through roles, skills and approvals you control.

| | |
| --- | --- |
| **Gateway** | One endpoint for direct provider APIs, hosted and self-hosted gateways and local runtimes. Model selection by capability, quality, latency and cost, with fallback. |
| **Free and paid, kept apart** | A free section by default. Paid is off until you authorize it with a monthly cost limit and entered prices. A free request never falls back to a paid model. |
| **Drop-in API** | OpenAI-style and Anthropic-style endpoints, plus `/v1/responses`, with streaming and tool calls. |
| **Governed agents** | Built-in roles and skills, plugins as declarative JSON, and single-use user approval for anything external or irreversible. |
| **Sandboxed execution** | An unprivileged Linux worker (Bubblewrap) runs approved file and command jobs. |
| **Isolation** | Tenants and projects separated by PostgreSQL row-level security. Provider keys encrypted with AES-256-GCM. |
| **One install path** | `npm` and the `free-ai` command. PostgreSQL is the only external dependency. |

<p align="center">
  <img src="docs/assets/screenshots/public-home.png" alt="Home page of the web console" width="49%">
  <img src="docs/assets/screenshots/public-providers.png" alt="Provider directory" width="49%">
</p>

<a name="quick-start"></a>

## <picture><img src="assets/icons/section-rocket.svg" width="22" height="22" align="absmiddle" alt=""></picture> Quick start

Requires Node.js 22+, npm and a PostgreSQL server you control.

```bash
npm install --global free-online-ai-platform   # not published yet; use "From source" below
free-ai install --admin-database-url "postgresql://admin:PASSWORD@127.0.0.1:5432/free_ai_platform"
free-ai start
free-ai url                                     # open the web console
free-ai config get BOOTSTRAP_TOKEN --reveal     # one-time token to create the first owner
```

`install` uses the admin URL once (it is not stored) to create a restricted `freeai_app` role, migrate the database and write a private configuration with generated secrets. The app refuses to run as a superuser or `BYPASSRLS` role, because that would disable tenant isolation. Back up `SECRETS_MASTER_KEY` (`free-ai config get SECRETS_MASTER_KEY --reveal`): stored provider keys cannot be recovered without it.

<details>
<summary><b>From source</b></summary>

```bash
pnpm install --frozen-lockfile
pnpm cli:build
node packages/cli/bin/free-ai.js install --admin-database-url "postgresql://..."
node packages/cli/bin/free-ai.js start
```

</details>

<a name="how-a-request-flows"></a>

## <picture><img src="assets/icons/section-workflow.svg" width="22" height="22" align="absmiddle" alt=""></picture> How a request flows

<p align="center"><img src="docs/images/model-routing-lifecycle.svg" alt="Request, policy checks, provider selection and recorded outcome" width="100%"></p>

1. A user, workflow step or agent sends a request to a project (`POST /api/v1/projects/{projectId}/ai/execute`). Nothing talks to a provider directly.
2. The **selector** filters models by capability, context window and privacy approval, then ranks them (best quality, best speed, lowest cost or balanced).
3. The **gateway** re-checks the choice (provider healthy, model enabled, tier rule, free quota) and decrypts the key only for that call.
4. On a retryable failure it tries the next best model, up to `maxFallbacks`. The outcome, tokens and cost are recorded per project.

Projects hold the work (members, tasks, files, workflows) and are isolated by row-level security. Agents are reusable, versioned definitions; they get no access to a project until a workflow in it runs them, and their memory is per project.

<a name="providers"></a>

## <picture><img src="assets/icons/section-server.svg" width="22" height="22" align="absmiddle" alt=""></picture> Providers

<p align="center"><img src="docs/assets/brand/provider-presets.svg" alt="Provider connection presets" width="92%"></p>

Presets configure endpoints only; they are not proof of a working credential, live model access or a free quota. Verify each connection and the provider's current terms. Provider names and logos are trademarks of their owners, shown only to identify services (logos from the MIT-licensed `@lobehub/icons-static-svg`; see `apps/web/assets/providers/NOTICE.txt`). Providers without an official logo there show an initials tile. No partnership or endorsement is implied.

| Source type | You provide | Examples |
| --- | --- | --- |
| Direct provider API | API key and documented endpoint | OpenAI, Anthropic, Google, Groq, Mistral |
| Hosted gateway | Gateway key and base URL | OpenRouter |
| Self-hosted gateway | Your gateway URL and credentials | LiteLLM, Bifrost, OmniRoute |
| Local runtime | Local endpoint and model id | Ollama, LM Studio, vLLM, SGLang |

**Connect one:** open the provider connections page, pick the source type, enter the documented base URL and key, run the connection test, discover models, pick eligible ones, then send a controlled test request. If a connection cannot be created, run `free-ai doctor`.

<p align="center"><img src="docs/images/ecosystem-connection-map.svg" alt="Direct providers, gateways and local runtimes connected to the platform" width="100%"></p>

<details>
<summary><b>Free quota and token accounting</b></summary>

**Token accounting.** Each gateway call records the provider's reported input and output tokens, duration, status, error code and routing metadata against the project (and task, if any) in `provider_usage`. Usage is viewable per provider. For free providers, the quota that actually limits you is the one your provider account has: the platform does not mint or pool free capacity. **Free quota.** A limited-free model (`FREE_LIMITED` / `VERIFIED_LIMITED`) can be enabled only when its definition carries a `quota` with positive integer limits (`requestsPerMinute`, `requestsPerDay`, `requestsPerMonth`, `tokensPerDay`, `tokensPerMonth`) copied from the provider's documentation. Before each call the gateway counts the model's recorded calls in the minute, UTC-day and UTC-month windows (failed calls included; calls without token numbers are charged at the request's estimate) plus calls still in flight, and refuses with `FREE_QUOTA_EXCEEDED` instead of calling the provider; the router then falls back to another eligible free model. The count is per tenant and model, not per user, key or agent, and in-flight tracking assumes one API process. The provider's own account limit still applies and may be stricter; the platform does not mint or pool free capacity.

</details>

<details>
<summary><b>Paid API section</b></summary>

Paid models (Anthropic via the native Messages API, OpenAI via the native Responses API, or any OpenAI-compatible paid endpoint such as DeepSeek) are **off by default** and kept apart from the free section.

1. Add the provider with its own API key (preset **Anthropic** or **OpenAI**; billing `PAY_PER_TOKEN`, free-tier status `PAID`) and add its models with their **input and output price per million tokens**. A paid model cannot be enabled without both prices.
2. In **Models → Platform-wide policy**, enable paid models, set a **monthly cost limit (USD)** and tick **Authorize paid spending**. Authorization is refused without a positive limit.
3. Send requests with `"tier": "PAID"` and an explicit `max_tokens`. Before each call the gateway reserves the worst-case cost (prompt size plus the full output allowance) and refuses the call if month-to-date spend plus in-flight reservations would pass the limit.
4. The actual cost (provider-reported tokens × your prices) is stored per request in `provider_usage.cost`; if a provider omits token counts the worst case is recorded and flagged as an estimate.

Limits: prices are entered by you and not fetched; streaming and tool use are not supported on the native adapters; in-flight reservations are tracked in memory (single API process).

</details>

<a name="governed-agents"></a>

## <picture><img src="assets/icons/section-bot.svg" width="22" height="22" align="absmiddle" alt=""></picture> Governed agents

Each agent holds **roles**; each role is a set of **skills**; each skill lists **actions** from one fixed catalog (`apps/api/src/modules/catalog/action-catalog.ts`). Risk is defined only there and cannot be lowered by custom skills or plugins.

| Risk | Examples | Rule |
| --- | --- | --- |
| `READ`, `WRITE_REVERSIBLE` | Read or write inside the project | Allowed when the role holds the action |
| `EXTERNAL`, `IRREVERSIBLE` | Commands, pushes, installs, paid calls, deletes, migrations | Need a recorded, single-use, 24-hour user approval bound to the exact action and payload |
| `FORBIDDEN` | Reading plain secrets, disabling audit, leaving the sandbox | Never executable |

- **Built in:** 9 roles and 13 skills (development, orchestration, infrastructure, security, documentation). The reserved `operator` role is the signed-in user acting directly and can never be given to an agent.
- **Extend:** custom skills, roles and plugins are JSON. Plugins are declarative only (no code stored or run), install **disabled**, and enabling lists the actions that will need approval.
- **Orchestrator:** one goal becomes a validated plan and tasks from a free model; it executes nothing.
- **Agent tools:** an agent step that declares tools (`file.read`, `file.write`, `file.delete`, `command.run`) loops up to 3 turns: the model proposes up to 5 jobs, each is checked against the step role and sent through the gate, and finished results go back to the model as untrusted data. The step ends `COMPLETED`, `AWAITING_APPROVAL`, `JOBS_PENDING` or `MAX_TURNS`. After you approve, replay the saved request. Config: `roleKey`, `deviceId`, `workspaceId`, optional `jobTimeoutMs`.
- **Runtime:** the Linux worker (`services/ai-runtime`) ignores any `approved` flag sent by clients. The API asks the gate, answers `202 APPROVAL_REQUIRED` with an approval id, and queues the job when you repeat the same request after approving.
- **Where:** web console (Agents page, project approvals), desktop app (native approval dialog) and terminal (`free-ai login`, `skills|roles|plugins|agents`, `approvals approve` in an interactive terminal only, `plan <projectId> "<goal>"`).

<a name="use-it-from-other-tools"></a>

## <picture><img src="assets/icons/section-plug.svg" width="22" height="22" align="absmiddle" alt=""></picture> Use it from other tools

Tools that speak the OpenAI or Anthropic protocol can use the platform as their model endpoint: `POST /v1/chat/completions`, `GET /v1/models`, `POST /v1/messages`, `POST /v1/responses`. Create a project API key (`fai_…`, shown once, stored hashed) in the project's **API keys** panel and send it as `Authorization: Bearer` or `x-api-key`. `model` is `auto` or `provider/model`; requests run in the FREE tier.

<details>
<summary><b>Details: keys, streaming, tools, unsupported features</b></summary>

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

</details>

<a name="cli"></a>

## <picture><img src="assets/icons/section-terminal.svg" width="22" height="22" align="absmiddle" alt=""></picture> CLI

| Command | Purpose |
| --- | --- |
| `free-ai install` / `start` / `stop` / `restart` / `status` | Set up, run under a restarting supervisor, check health |
| `free-ai update` / `rollback` | Update from npm with a verified backup and automatic rollback; revert to the previous version |
| `free-ai doctor` / `logs` / `config` | Diagnose, read logs, read and set configuration |
| `free-ai backup` / `restore` | Verified PostgreSQL backup and restore into an empty database |
| `free-ai uninstall` | Remove the package (`--purge` also deletes local config, keys and logs; the database is never dropped) |

Data lives in `%LOCALAPPDATA%\FreeAI` (Windows), `~/Library/Application Support/FreeAI` (macOS) or `~/.local/share/free-ai` (Linux); override with `FREE_AI_HOME`. Updates replace only the npm package. Migrations are forward-only, so `rollback` reverts application files, not the schema.

<a name="status"></a>

## <picture><img src="assets/icons/section-activity.svg" width="22" height="22" align="absmiddle" alt=""></picture> Status

| Area | State |
| --- | --- |
| API, web console, PostgreSQL with forced row-level security | Implemented. Migrations 0000-0017 applied on a real PostgreSQL 16 |
| `free-ai` CLI | Implemented. CLI smoke tests pass on Linux, macOS and Windows in CI. Clean install from a local tarball verified; registry publish not done |
| Gateway, free/paid tiers, 42 presets, streaming | Implemented. No live call to an external provider verified |
| Roles, skills, plugins, approvals, orchestrator | Implemented; checked with ad-hoc scripts that are not in the repository |
| Linux runtime (Bubblewrap) | Exercised on a real Linux host against a mock API |
| Agent tool loop in workflows | Implemented; tested with mocks only, never run end to end |
| Windows and macOS runtime | Not available (Linux only) |
| Desktop app | Packaging passes in CI on all three systems; installers are unsigned and the first run cannot provision a database |

**Known limits**

- Free quotas are enforced per tenant and model from limits you enter, not per user or key. In-flight tracking assumes one API process.
- Native Anthropic and OpenAI Responses adapters are unverified against the live vendors and do not stream or call tools natively.
- No chat workspace and no automatic project language detection.
- No multi-node or failover support.
- The owner removed all automated tests, so regressions are caught only by build, type, dependency and security checks.

<a name="security-and-license"></a>

## <picture><img src="assets/icons/section-shield-check.svg" width="22" height="22" align="absmiddle" alt=""></picture> Security and license

See [SECURITY.md](SECURITY.md) and [PRIVACY.md](PRIVACY.md). Licensed under [Apache-2.0](LICENSE).

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/signature-dark.svg">
    <img src="assets/signature-light.svg" alt="Signature of Mr. Joe, copyright 2026" width="260">
  </picture>
</p>
