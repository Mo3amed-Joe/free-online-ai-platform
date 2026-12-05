# What it is, and where it stands

Free Online AI Platform is a self-hosted control plane. You connect model sources you already have access to (your own provider keys, gateways you run, local model servers, access platforms). The platform keeps a free-first policy, records what it routes, and lets agents and workflows work inside isolated projects.

![Capability map](../diagrams/capability-map.svg)

## Feature matrix

| Area | Status | Notes |
| --- | --- | --- |
| Owner bootstrap, sessions, CSRF, roles, tenants, projects | Implemented | One-time bootstrap token; forced first password change |
| Tenant isolation | Implemented | PostgreSQL row-level security on every tenant table; `pnpm acceptance:rls` passed 27 checks as a non-superuser role on PostgreSQL 16 (2026-12-05); migration `0020` closed a gap on six runtime tables. See [migrations](../development/migrations.md) |
| Quota reservation on PostgreSQL | Implemented | `pnpm acceptance:quota` passed 11 checks across 4 OS processes: 100 attempts against a limit of 40 yielded exactly 40 successes; release, settlement, SIGKILL and window rollover were exercised. Reservations are counters, not rows (no expiry, no per-reservation id), so a crashed reservation remains counted until its window ends |
| Backup and restore | Partial | A manual `pg_dump`/`pg_restore` round trip into a second database preserved one tenant, 50 forced-RLS tables, all 53 policies and 20 migration rows; shipped backup scripts, Docker volume path and scheduled backups remain unverified |
| Encrypted provider keys | Implemented | AES-256-GCM, versioned keyring. A re-encryption tool for existing rows is not built |
| Unified gateway (OpenAI-compatible) | Implemented | Free-only eligibility per model offer. SSE streaming, mock-tested |
| Automatic routing and fallback | Implemented | Selection by route mode; fallback only on retryable errors before output; never to paid |
| Native adapters (Anthropic, Gemini, Cohere, Bedrock) | Implemented | Written from public vendor docs; mock-tested only, not verified against real services. Bedrock has no streaming |
| `/v1/messages`, `/v1/responses` | Implemented | Mock-tested only |
| Provider quota counters | Implemented | Migration `0016` applied. Limits are operator-declared and usage is measured locally; provider-native quota synchronization is not implemented. Reservation lifecycle limitations are listed above |
| Provider directory (180 entries) with search/filter API | Implemented | Directory only. No entry is verified against its vendor |
| Connection presets | Partial | 19 presets for the generic OpenAI-compatible adapter. A preset is endpoint configuration, not a verified free tier |
| AI Ecosystem screen (add, test, discover, enable, edit, rotate key, disconnect) | Implemented | `pnpm acceptance:ecosystem` passed 49/49 checks against PostgreSQL 16 using a loopback mock upstream; no real FreeLLMAPI, LiteLLM or vendor connection is verified |
| Provider, connector and model identity marks | Implemented | Colour-coded provider monograms and semantic category marks appear in AI Ecosystem cards, provider directory rows and model rows; they are not official logos or verification badges |
| Per-model cost class | Implemented | FREE_VERIFIED, FREE_LIMITED, FREE_TRIAL, PAID, LOCAL, SUBSCRIPTION_REQUIRED, UNKNOWN_COST |
| Local runtime detection | Implemented | Loopback probe only; identity is not verified; nothing is started |
| Coding-agent detection | Implemented | Looks on PATH only |
| Routing decision record | Implemented | Stored with each usage record, never contains credentials |
| Agents, workflows, approvals | Partial | Model-only steps. No tool bridge, no autonomous project lifecycle |
| Execution runtime | Partial | Bubblewrap sandbox, Linux only |
| Web console | Partial | Overview, Projects, Providers, AI Ecosystem, Models policy, Settings, admin pages. Several sections show an honest "not available" state |
| Interface localization and RTL | Planned | Current web UI defaults to English LTR; Arabic user documentation is available, but a language switcher and verified RTL layout are not implemented |
| Desktop shell | Partial | Electron shell configured; installers not built, unsigned |
| Desktop: bundled CLI and remote-server connection | Implemented | Address validation, private settings file and hardening are unit-tested; the app itself has never been built, installed or run on Windows, macOS or Linux |
| npm CLI package | Not published | `free-ai` runs from the repository today |
| Declared limits and usage view | Implemented | In each AI Ecosystem card; limits are operator-declared, usage is measured here. Provider-reported remaining quota is not read |
| Image generation (OpenAI-compatible) | Implemented | Adapter operation `IMAGE` via `/images/generations`, routed under the free-only policy; mock-tested only; no console screen |
| Audio, transcription and video providers | Planned | |
| MCP server | Implemented | `POST /p/{projectId}/v1/mcp`, one `chat` tool via the free-only router; unit-tested only |
| MCP client library | Implemented | Streamable HTTP (JSON replies only), SSRF-guarded, allow-listed tools, schema-checked arguments, bounded text results; mock-tested |
| MCP server registry API | Implemented | `/api/v1/projects/{id}/mcp-servers` (CRUD, tool discovery, call). HTTPS only, no stored credentials, empty allow-list permits nothing, audited; mock-tested; migration `0019` applied in PostgreSQL 16 acceptance run |
| MCP registry console screen, per-call approvals and authenticated MCP servers | Planned | Users can only manage servers through the API today |
| Coding-agent task execution | Planned | Detection exists, execution does not |
| Durable conversations (API) | Implemented | Persisted per user and project; migration `0018` applied in PostgreSQL 16 acceptance run; no streaming, attachments or export |
| Project API tokens | Implemented | `fapt_…`, hashed; migration `0017` applied in PostgreSQL 16 acceptance run |
| `free-ai chat` (one-shot) | Implemented | Needs `FREE_AI_PROJECT_ID` and `FREE_AI_PROJECT_TOKEN`; tested against a mock server |
| Chat page in the web console (also inside the desktop app) | Implemented | Projects, persistent conversations, model field (`auto` or `provider/model`), stop, delete; rendering is unit-tested; never run against a live API. No streaming, regenerate, attachments or export yet |
| Interactive terminal chat | Planned | `free-ai chat` is one-shot |
| Paid section | Planned | Policy decided: separate opt-in, budget and accounting; never an automatic fallback |
| Signed installers, auto-update | Planned | |

## PostgreSQL acceptance evidence

PostgreSQL 16 acceptance run: all 20 migrations applied to an empty database; migration `0019` → `0020` upgrade applied; `pnpm acceptance:rls` passed 27 checks as a `NOSUPERUSER NOBYPASSRLS` runtime role; `pnpm acceptance:quota` passed 11 checks; `pnpm acceptance:ecosystem` passed 49/49 HTTP checks using a loopback mock upstream. The manual backup/restore round trip is documented in [migration verification](../development/migrations.md). These checks do not verify a real AI vendor, the Docker Compose stack, PgBouncer, failover or signed desktop installers.

## Principles

- **Free first.** Unknown, trial and paid offers are blocked from the free route. A free route never falls back to paid.
- **No fabricated state.** A connection or model is shown as available only after a real, successful check.
- **No evasion.** The platform does not create accounts, rotate identities or chain gateways to get around quotas or terms.
- **Keys stay server-side.** They are encrypted at rest and never returned to the browser.

See [Architecture](../architecture/README.md) and [Security](../security/README.md).
