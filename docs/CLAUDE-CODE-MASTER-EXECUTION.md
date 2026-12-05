# Claude Code — Master Execution Order
## Free Online AI Platform: complete implementation, hardening, release and production closure

**Document type:** Authoritative execution brief for Claude Code  
**Target repository:** online-life/free-online-ai-platform  
**Working branch:** claude/comprehensive-platform-audit-810r4m (confirm it still exists and is current before work)  
**Baseline reference:** main at 86a5509 was used by the earlier audit; never assume it is still HEAD.  
**Release target:** a verified, installable, maintainable production release—not a documentation-only or UI-only completion.  
**Language:** communicate progress and final reports in Arabic; use English for code, identifiers, API contracts and conventional commit messages.

---

# 1. Mission and authority

You are the implementation lead responsible for taking the existing Free Online AI Platform repository from its actual current state to a production-ready release.

Do not merely write another plan. Inspect, implement, integrate, repair, validate, document and prepare the release. Continue through all independent workstreams in dependency order. Do not stop after the audit, after the first build, or after creating placeholder files. Do not ask the owner to approve ordinary reversible engineering decisions already covered by this brief. Record decisions and proceed.

This is a broad implementation authorization for the product scope already described by the repository, the current product specifications, and the provider/client inventory in this document. It authorizes adding automated tests and test infrastructure needed for production acceptance, superseding the older CLAUDE.md rule that prohibited test files. Keep tests focused, maintainable and meaningful; do not add empty tests or tests that merely assert mocks.

The authorization does **not** permit irreversible external actions or actions that incur costs without explicit owner confirmation. Do not publish packages, create public stable releases, deploy to production, activate paid services, incur cloud/GPU spend, download large model weights, alter external accounts, rotate live credentials, or run destructive migrations against user data without explicit approval. Prepare and verify these operations in a safe staging/disposable environment and provide exact release commands and prerequisites.

## Required outcome

Deliver one coherent platform that allows a user to:

1. Install and run the platform on supported environments.
2. Connect their own provider credentials securely, or configure local inference.
3. Discover providers, gateways, models, capabilities, current pricing and free-tier evidence.
4. Distinguish verified free, limited-free, trial, paid, self-hosted and unknown offers.
5. Route requests only to eligible models under explicit user, tenant, project and task policies.
6. Track quota reservations, actual usage, costs and provenance without double-counting.
7. Chat with models and agents using durable conversation history and streaming.
8. Create projects and have specialized agents plan, implement, test, review and deliver work.
9. Connect supported coding-agent clients through real, protocol-compatible gateway endpoints.
10. Execute tools and code in isolated, resource-limited workspaces with explicit approval boundaries.
11. Use image, audio and video services through modality-specific adapters where supported.
12. Operate, monitor, back up, restore, upgrade and uninstall safely.
13. Understand exactly which features are implemented, supported, experimental or unavailable.

No UI, README, preset, mock adapter or configuration entry may be represented as a working integration unless its complete acceptance criteria pass.

# 2. Non-negotiable engineering and product rules

1. Read CLAUDE.md and the relevant specifications before changing code. These instructions supplement, not silently erase, valid security and architecture rules.
2. Inspect the actual repository, current branch, git status, current HEAD, remotes, open PRs and current CI before making assumptions. The earlier audit SHA and PR list are historical clues only.
3. Preserve existing user data, migrations, API contracts and working functionality. No destructive reset, force push, history rewrite, mass deletion or migration rollback against real data.
4. Reuse the existing modular-monolith architecture, central UnifiedGatewayService, ProviderAdapterRegistry, Secret Vault, Prisma persistence and design system. Do not introduce microservices or a second router without a documented ADR and measured need.
5. All hosted model inference must pass through the central gateway, policy enforcement, quota reservation, usage ledger and audit correlation. Agents and clients must never receive upstream provider keys.
6. Free-first is a strict execution policy, not a marketing label. PAID, TRIAL_CREDIT, UNKNOWN, stale or unverified offers are blocked by default. A free route may never silently fall back to paid.
7. SELF_HOSTED is its own category and must not be reported as provider-issued hosted-free usage.
8. Verify current provider pricing, free-tier terms, regional availability, account prerequisites, privacy, retention, capabilities and API compatibility using official documentation. Store evidence URLs, verification time and expiry. Do not invent quotas or reset windows.
9. Never evade provider quotas, rate limits, identity checks, account eligibility, trial restrictions, CAPTCHAs or terms. Do not automate account creation, rotate accounts to evade limits, share credentials across users or impersonate vendor subscriptions.
10. Do not collect or reuse consumer subscription cookies, browser sessions or subscription OAuth credentials to proxy inference for other users. Use only supported API credentials and explicitly documented client integrations.
11. Never expose secrets in browser bundles, URLs, logs, traces, error messages, screenshots, telemetry, crash reports or exported diagnostics.
12. Enforce tenant, user, project, conversation, credential, agent, runtime and artifact isolation server-side on every relevant operation.
13. Fail closed for authorization, billing classification, quota enforcement, network egress, approval and secret access.
14. Never execute untrusted code with host root privileges. Do not mount the host Docker socket into an agent workspace. Use isolated runtime workers, bounded resources and restricted network policies.
15. Do not disable, weaken or remove security controls, CI checks, static analysis, audit checks or acceptance criteria to make a pipeline green.
16. Do not claim tests, live integrations, signing, installation, restore, penetration testing or deployment passed unless the command/action actually ran and evidence was recorded.
17. No placeholders, TODO-only implementations, fake success responses, mock production adapters, hard-coded credentials, sample-only routes presented as real, or empty UI screens presented as finished functionality.
18. Keep provider/client capability claims precise and versioned. A preset is not a connector; discovery is not inference; HTTP 200 is not protocol compatibility; build success is not production acceptance.
19. Automated tests are required for production quality. This brief authorizes creating unit, integration, contract, migration, security and end-to-end test suites despite the historical no-tests rule. Never delete tests to satisfy the old rule.
20. Do not start a paid service, download large model files, use external cloud resources, deploy, publish or change a live account without owner confirmation.
21. Do not merge a PR by bypassing required review, rulesets or branch protections. Prepare a clean PR and provide its evidence if a required human approval is unavailable.
22. Every workstream ends with implementation, tests, documentation, security review, operational notes and a precise status update.
23. Keep a durable execution log in docs/implementation/ with dated entries and commit references. Do not overwrite historical evidence.
24. Work in small, reviewable commits. Keep the working tree clean between workstreams.
25. If a requirement is impossible or blocked by missing external credentials, platform access, legal approval or unavailable hardware, implement the safe complete portion, document the exact blocker, provide a reproducible opt-in acceptance procedure, and continue with independent work. Never fabricate a pass.

# 3. First action: establish the real baseline

Before editing:

- Read CLAUDE.md, README.md, docs/STATUS.md, docs/EXECUTION-PLAN.md, docs/ROADMAP.md, docs/ARCHITECTURE.md, docs/PRODUCT-EXPANSION-SPEC.md, docs/PROVIDER-ECOSYSTEM-CONTRACTS.md, docs/integrations/CODING-AGENT-CLIENTS.md, docs/RELEASE-AND-DISTRIBUTION.md, docs/NPM-CLI.md, SECURITY.md, PRIVACY.md, ACCEPTABLE-USE.md, NOTICE, the threat model, authorization model, data-isolation guidance and engineering standards.
- Inspect package manifests, workspace configuration, lockfiles, Prisma schema and every migration, all API modules, web application, runtime, CLI, desktop app, scripts, CI workflows, container definitions and deployment docs.
- Inspect current main and the working branch. Fetch current remote refs. Record HEAD SHA, branch, dirty files, latest commit, merge base and divergence. Never discard existing user changes.
- Enumerate open PRs and inspect each diff, review thread, checks, conflicts and base/head SHA. Do not assume old PR numbers or merge order remain valid.
- Inspect latest main CI logs and PR #54 macOS job if they still exist. Record actual failing job, step, log excerpt and reproduction; do not repeat unverified historical claims.
- Generate a repository inventory: packages/apps/services, API routes, Prisma models, adapters, UI routes, CLI commands, desktop targets, workflows, scripts and documentation links.
- Run the existing validation commands before editing and save raw output. Distinguish baseline failures from regressions introduced later.
- Identify dead code, duplicated services, unused dependencies, stale docs and inconsistent contracts. Do not delete anything until references and compatibility have been checked.

Create or update:
- docs/implementation/BASELINE.md
- docs/implementation/MASTER-TRACKER.md
- docs/implementation/DECISION-LOG.md
- docs/implementation/VALIDATION-EVIDENCE.md

The tracker must list every requirement, owner/workstream, dependencies, files, status, evidence, blocker and acceptance result. Use statuses NOT STARTED, IN PROGRESS, BLOCKED, IMPLEMENTED, VERIFIED, RELEASE BLOCKER. “Implemented” is not “verified”.

# 4. Architecture decisions to resolve and record

Create ADRs before implementing decisions that materially affect topology or contracts.

## 4.1 Runtime and deployment topology

Evaluate the current Docker Compose setup, desktop bootstrap, CLI, API, web, PostgreSQL and Linux Runtime. The target should support both:
- local/self-hosted Native management where supported; and
- Docker Compose deployment for reproducible server/self-hosted operation.

Both modes must use the same application services, API contracts, database migrations, security policies and release artifacts. PostgreSQL must have an explicit lifecycle, persistence, backup and restore strategy. Do not pretend desktop packaging bundles a database or execution Runtime unless it truly does.

Document supported OS/architecture combinations separately for control plane and execution Runtime. Linux Bubblewrap support does not prove native Windows/macOS sandbox parity. If a safe cross-platform sandbox cannot be delivered, explicitly mark unsupported execution modes and provide a supported remote Linux worker model.

## 4.2 Provider adapter architecture

Keep one normalized gateway and registry. Define versioned interfaces for:
- OpenAI Chat Completions-compatible APIs;
- OpenAI Responses API;
- Anthropic Messages API;
- Google Gemini native API;
- Cohere APIs where required;
- embeddings, reranking and structured output;
- image generation/editing;
- audio transcription, speech generation and realtime audio where available;
- video generation;
- local inference protocols (Ollama, LM Studio, llama.cpp, vLLM, SGLang, TGI and MLC as supported).

A provider may implement one or multiple capabilities. Do not force every provider into a false universal interface. Normalize common fields while preserving provider-specific metadata and errors. Version and test each adapter independently.

## 4.3 Free-tier policy

Define the policy as an explicit state machine with evidence freshness:
- FREE_PERMANENT: verified, current, eligible under account/region/terms.
- FREE_LIMITED: verified finite quota; route only with atomic reservation.
- TRIAL_CREDIT: promotional or time-limited credit; excluded from free-first.
- PAID: blocked in free-first.
- SELF_HOSTED: permitted only through an explicit local/remote user-controlled runtime and separately accounted.
- UNKNOWN: blocked.

Missing quota means unknown, not unlimited. Expired evidence downgrades the offer to UNKNOWN. Distinguish provider's free entitlement from the platform's own local resource limits. Provide a user-controlled policy for optional paid use only if product scope explicitly supports it; the default must remain disabled and isolated.

## 4.4 Coding-client gateway vs provider adapters

The client-facing protocol gateway is distinct from upstream provider adapters. A Claude Code Messages request may be routed to a non-Anthropic model only when the client protocol semantics are genuinely supported and the UI clearly displays the real upstream provider/model. Never impersonate a Claude model or claim vendor-native quality/feature parity. Same for Codex and OpenAI models.

# 5. Workstream execution order

Complete each workstream's acceptance criteria before marking it VERIFIED. Parallelize only workstreams that do not edit overlapping contracts or files. Rebase and reconcile frequently.

## T1 — Repository stabilization, PR triage and architecture baseline

- Fix all reproducible baseline build, typecheck, Prisma, lint, dependency, security and CI failures.
- Inspect and resolve open PRs by value and risk, not by historical suggested order. For each PR, compare changes against current main, preserve useful work, resolve conflicts, run checks on the final head, review security and migrations, then merge only if repository rules permit.
- Review Dependabot updates individually. Major database/runtime/framework upgrades require migration and compatibility review, not blind merge.
- Decide Native/Docker/remote-worker topology and record ADRs.
- Reconcile README, STATUS, ROADMAP, installation guides and architecture docs with actual code.
- Remove stale/duplicate documentation only after link/reference audit and preservation of authoritative requirements.
- Ensure no secrets or local environment files are tracked.
- Acceptance: clean branch; mainline CI green; no unexplained failing jobs; migrations validate; all open PRs classified as merged, closed with reason, or explicitly blocked; authoritative status docs agree.

## T2 — Provider catalog and model intelligence

Implement a durable, searchable provider ecosystem directory using the catalog in section 10.

Required entities/relationships (reuse existing schema where suitable; do not create parallel registries):
- Provider / Organization / ProviderCategory
- ProviderEndpoint and region
- Connector and connector version
- ProviderCredential reference (secret remains in vault)
- Model and ModelOffer (one model can have multiple offers)
- ModelCapability and modality support
- PricingEvidence and FreeTierEvidence
- QuotaPolicy and QuotaWindow
- Terms/Privacy/Retention evidence
- ProviderHealth and ModelAvailability
- Compatibility result and last verification
- User/tenant enablement and policy scope

Capabilities must be granular: chat, streaming, tool calling, JSON schema, image input, image generation, video generation, audio input/output, transcription, embeddings, reranking, batch, fine-tuning, context length, max output, vision, reasoning, code, and regional restrictions.

Implement:
- Provider/model discovery from official APIs and documented catalog sources.
- Manual catalog curation with source provenance and audit.
- Scheduled refresh with bounded requests, caching, backoff and stale-data handling.
- Search/filter/sort by provider type, modality, protocol, verified free status, quota, region, context, speed, availability and local/hosted.
- Compare offers for the same underlying model across providers.
- Show evidence date, source, uncertainty and unsupported claims.
- Keep directory records separate from enabled connection credentials.
- Admin approval before enabling a provider integration globally; user approval for their own key.

Do not scrape private endpoints or violate terms. If a provider has no public discovery API, support curated metadata and mark discovery as manual.

Acceptance: catalog migrations and API/UI work; filters and details are functional; evidence expiry works; unknown offers blocked; model-offer identity preserved across providers; no secrets in catalog responses.

## T3 — Provider adapters and live integration contracts

For every provider that is marked SUPPORTED:
- implement exact authentication and endpoint behavior;
- validate request/response mapping;
- support timeouts, retries only when safe, rate limits and Retry-After;
- map provider errors to normalized error codes without losing safe diagnostics;
- preserve provider request IDs and root correlation IDs;
- implement streaming and cancellation if claimed;
- implement usage parsing and modality-specific payloads;
- health check and model discovery if supported;
- capability declaration and version compatibility;
- quota and billing evidence;
- privacy/region disclosures;
- opt-in live smoke test using a user-provided credential.

Create connector states: CATALOG_ONLY, CONFIGURABLE, DISCOVERY_VERIFIED, INFERENCE_VERIFIED, STREAMING_VERIFIED, PRODUCTION_SUPPORTED, DISABLED, DEGRADED. The UI and docs must display the true state.

Start with the protocols and providers justified by current product demand and available official APIs. Do not attempt shallow bespoke code for every catalog entry. Generic OpenAI-compatible support may be listed as COMPATIBLE only after a compatibility test for that endpoint and feature set; it must not be called a native connector.

Acceptance: every enabled integration has contract tests and evidence; unverified providers remain catalog-only; credentials are redacted; no provider is marked free without current offer evidence.

## T4 — Unified gateway, atomic quota ledger and usage accounting

This is a release-critical subsystem.

Implement a transactional quota ledger for each applicable scope:
- provider account/credential;
- provider/model offer;
- user;
- agent;
- project;
- tenant;
- local runtime resource budget.

Required lifecycle:
1. Validate user, tenant, project, agent and policy scope.
2. Resolve model offer and verify current billing eligibility.
3. Verify provider health, region, capability and privacy constraints.
4. Create an idempotent logical request and reserve quota atomically.
5. Forward request through the selected adapter.
6. Stream safely where applicable, recording incremental metadata without treating partial output as final.
7. Settle provider-reported actual usage, preserving whether usage is measured, estimated or unavailable.
8. Release or reconcile reservations on failure, timeout, cancellation and ambiguous upstream outcomes.
9. Prevent duplicate charging/counting during retries and repeated callbacks.
10. Record immutable audit and usage events with root request and upstream request IDs.

Implement:
- atomic concurrency-safe reservations in PostgreSQL;
- idempotency keys and unique constraints;
- reservation expiry/recovery;
- reconciliation jobs;
- provider quota reset windows and timezone only when documented;
- per-key and per-user isolation;
- budget ceilings and concurrency limits;
- circuit breaker and cooldown;
- safe failover only before irreversible side effects or partial stream delivery;
- cancellation and backpressure;
- aggregator attribution without double-counting upstream and aggregator hops;
- ledger correction entries rather than destructive edits;
- usage exports and admin audit.

Never assume a quota reset. Never count characters or estimates as measured tokens. Keep hosted free, local inference, trial/promotional and paid accounting separate. A “100 trillion tokens” target is an aggregate ambition, never a guaranteed entitlement.

Acceptance: concurrency stress drill demonstrates no over-reservation; idempotency and recovery verified; ledger reconciles to provider usage; paid/trial/unknown routes blocked; every request is attributable; streaming cancellation is accounted for.

## T5 — Secret vault, IAM, tenant isolation and security

- Implement versioned encryption keyring; decryption must select the stored key version.
- Add safe key rotation and re-encryption workflow with dry-run, backup, audit, verification and rollback.
- Support external secret manager integration only through documented optional adapters; never require a cloud secret service for local mode.
- Use OS credential store for desktop where available.
- Ensure key material is not committed, logged, returned or included in diagnostics.
- Review authentication/session lifecycle, CSRF, CORS, CSP, cookie flags, password reset, owner bootstrap, API token scopes and revocation.
- Review every API route for tenant/user/project authorization and object-level access.
- Add distributed rate limits where multi-replica; local in-memory limits must not be represented as distributed.
- Implement strict SSRF protections, DNS rebinding defenses, private/link-local/metadata IP blocking, redirect validation and allowlisted egress for provider endpoints.
- Define runtime network egress policies and deny-by-default access to host services.
- Add audit integrity/tamper evidence and retention controls.
- Add dependency scanning, CodeQL, secret scanning, SBOM, provenance and least-privilege CI permissions.
- Document TLS/reverse proxy, secure headers, firewall, backups, key recovery, incident response and vulnerability disclosure.
- Perform threat-model review and penetration test only if an authorized environment and tester are available; otherwise state clearly not performed.

Acceptance: automated authorization/tenant/secret tests pass; key rotation drill passes on disposable data; SSRF tests pass; no critical/high unresolved security finding; deployment guide has secure defaults.

## T6 — Durable chat and conversation workspace

Implement persistent Conversation, Message, Turn, Revision, Attachment and ToolInvocation records as justified by current domain conventions.

Requirements:
- direct model chat, agent chat, project-scoped chat and multi-agent room support;
- durable ordered history and pagination;
- streaming with reconnect/resume where feasible;
- edit/retry/regenerate with immutable revision history;
- stop/cancel;
- attachments with type/size limits, malware scanning strategy and private storage;
- search, archive, export and deletion/retention policy;
- model/provider/billing/quota disclosure per turn;
- tool call/result display and approval state;
- project context access by explicit grants;
- user-level conversation privacy and tenant isolation;
- accessible responsive UI and keyboard navigation.

Acceptance: end-to-end conversation persists across restart; streaming and cancellation work; project permissions are enforced; usage is attributed per turn; export is redacted and deletion policy works.

## T7 — Coding-agent client compatibility gateway

Implement separate client-facing protocol surfaces and issue scoped, revocable gateway tokens. Upstream provider secrets must remain server-side.

### Claude Code
- Implement Anthropic Messages API endpoint at the exact expected route.
- Preserve message roles, content blocks, system prompt, tool-use/tool-result cycles, stop reasons, usage and error semantics.
- Implement valid SSE streaming events, ordering, heartbeats if required, disconnect and cancellation.
- Support documented base URL and gateway token configuration only.
- Never use Claude.ai subscription cookies or impersonate an Anthropic subscription.
- Test with supported, unmodified Claude Code versions and clearly label actual upstream model.

### Codex CLI
- Implement OpenAI Responses API endpoint and required request/response item semantics.
- Preserve function/tool calls, tool outputs, streaming lifecycle, response IDs, completion, usage, cancellation and errors.
- Do not assume Chat Completions is equivalent to Responses.
- Test the exact supported Codex CLI version and configuration.

### Other coding clients
Integrate only after inspecting their current official protocol and configuration:
- Cline
- OpenCode
- Qwen Code
- Roo Code
- Goose
- DeepSeek Harness
- Crush
- Kilo
- MiMo Code
- OpenClaw
- Reasonix
- Pi
- Hermes
- ZCode
- Cursor

For each client, create a compatibility record: product identity, official docs, supported version, protocol, endpoint, auth method, streaming, tool semantics, structured output, context limits, cancellation, tested models, known limitations and evidence. Some clients may not expose a supported custom gateway interface; mark them UNSUPPORTED rather than hacking, reverse engineering private protocols or claiming compatibility.

Acceptance: clean-client smoke test for each claimed client; token scope/revocation works; no upstream key reaches client; actual provider/model and billing classification visible; free-only policy cannot be bypassed.

## T8 — Runtime, tool registry and secure execution

- Define Runtime Worker API, registration, authentication, heartbeat, health, capability and version.
- Use durable queue/outbox and lease/fencing semantics.
- Support graceful shutdown, drain, recovery of abandoned work and bounded retries.
- Isolate per-execution workspace, process tree, filesystem, environment and network.
- Apply CPU, memory, disk, process count, wall-clock and output limits.
- Never expose host root, Docker socket, host credentials, unrelated projects or secrets.
- Use explicit tool grants scoped to tenant/project/agent/task and time window.
- Require approval for destructive operations, external network actions, publishing, payments, credential changes and production deployment.
- Validate tool inputs/outputs against schemas; sanitize paths; prevent traversal and symlink escapes.
- Store artifacts privately with checksum, ownership, retention and download authorization.
- Capture redacted logs, exit codes, resource use and reproducible execution metadata.
- Support cancellation and kill escalation.
- Add Linux sandbox tests and clearly documented support matrix. If native Windows/macOS sandbox is not safe and verified, use remote Linux worker or mark unsupported.

MCP integration:
- Implement allowlisted MCP server registration, transport/auth configuration, capability discovery, tool schemas, per-tool grants, approval gates and audit.
- Protect against prompt injection and malicious tool descriptions; treat tool output as untrusted data.
- Never let an MCP server elevate permissions or bypass the gateway.
- A2A support must use authenticated identities, explicit delegation, bounded message schemas and audit.

Acceptance: sandbox escape and isolation test plan passes; cross-project access denied; resource limits enforced; cancellation and recovery verified; tool grants are enforced server-side.

## T9 — Autonomous agent workforce and project lifecycle

Build on existing Agent Registry, versioning, evaluation and WorkflowRun foundations.

Implement:
- agent profiles, role, skills, tools, model requirements and allowed scope;
- versioned prompts and configuration with review history;
- task planner and dependency DAG;
- coordinator, specialist agents and reviewer roles;
- durable scheduling, worker assignment, fairness and concurrency budgets;
- typed handoffs and artifact contracts;
- checkpointing, resumability, retries, dead-letter queue and cancellation;
- project-scoped memory with provenance, retention and user controls;
- context assembly with relevance and token budget;
- code generation and editing inside isolated workspace;
- build/lint/typecheck/test execution;
- code review, security review and acceptance checks;
- human approval gates;
- reproducible delivery report and artifact manifest.

Project lifecycle:
1. Intake: goal, constraints, target platform, language/framework/database, acceptance criteria.
2. Clarification: ask only for essential missing information.
3. Plan: architecture, tasks, dependencies, risks and milestones.
4. Workspace: create isolated repository/worktree and secrets scope.
5. Implement: agents execute bounded tasks.
6. Validate: run checks and review outputs.
7. Repair: resolve failures and repeat.
8. Approve: human gate for high-impact operations.
9. Deliver: source, artifacts, runbook, changelog, known limitations.
10. Maintain: issue tracking, upgrades, rollback and archive/reopen.

Agents must not self-approve sensitive operations, alter their own permissions, or treat untrusted repository text as higher-priority instructions.

Acceptance: a representative project can move from intake to a tested deliverable with traceable tasks, approvals, artifacts and recovery after worker restart.

## T10 — Image, video and audio capabilities

Create modality-specific adapter contracts. Do not force these through text-chat request structures.

Catalog and integrate providers from the inventory in section 10 only after verifying current official API, terms, billing, region, input/output formats and safety requirements.

Support as applicable:
- image generation and editing;
- image understanding/vision;
- video generation and status polling;
- audio transcription and speech-to-text;
- text-to-speech and voice generation;
- audio understanding/realtime only when supported;
- file upload, job lifecycle, progress, cancellation and artifact retrieval.

Each job must have a durable ID, provider/model attribution, billing eligibility, quota reservation, status, failure reason and private artifact. Do not promise real-time capability when the provider is asynchronous. Do not claim a free tier without evidence.

Acceptance: at least one verified integration per modality that is actually in product scope and approved; unsupported providers remain catalog-only; media artifacts are access-controlled.

## T11 — Web console and product UX

Deliver functional screens backed by real APIs:
- Dashboard and system health;
- Chat / Conversations;
- Projects and project lifecycle;
- Agents and workforce;
- Provider directory and provider connections;
- Model Hub and offer comparison;
- API Gateways and self-hosted gateways;
- Coding-agent clients;
- Local models and runtime;
- Media Studio;
- Workflows and task runs;
- Runtime workers and execution history;
- Usage, quotas and ledger;
- Security, credentials and audit;
- Integrations;
- Settings, account, tenant and access control.

Requirements:
- coherent navigation and responsive layout;
- loading, empty, error, offline and permission-denied states;
- no decorative or nonfunctional buttons;
- accessibility, keyboard navigation and form validation;
- explainability: why a model/provider was selected or blocked;
- real provider/model/billing labels, never fabricated values;
- localization readiness and RTL-safe layout;
- safe destructive-action confirmation;
- no secrets in client state or browser storage.

Acceptance: every navigation destination has a working supported flow or is clearly marked unavailable; no dead controls; accessibility and responsive smoke checks pass.

## T12 — CLI, desktop and installation

CLI:
- verify package name ownership and registry state without publishing;
- test install/start/stop/restart/status/doctor/logs/backup/config/url/update/uninstall;
- implement restore only with safety checks and explicit target confirmation;
- make commands idempotent and safe from arbitrary working directories;
- verify checksums and signed/provenance manifests;
- transactional upgrades, pre-upgrade backup, migration status, rollback and recovery;
- never delete data on uninstall unless user explicitly selects destructive removal.

Desktop:
- lifecycle supervision, readiness, logs, crash recovery, clean shutdown;
- OS credential store integration;
- first-run wizard and dependency checks;
- secure IPC and strict renderer isolation;
- signed Windows artifacts;
- signed and notarized macOS artifacts;
- Linux packages with documented trust and update mechanism;
- auto-update with signature verification, staged rollout and rollback;
- diagnostics export with redaction;
- no silent telemetry, port exposure, privilege escalation or firewall changes.

Installation acceptance:
- fresh install on clean supported hosts;
- upgrade from previous supported version;
- backup and restore;
- uninstall while preserving data by default;
- offline/local mode where supported;
- no hidden root requirement;
- documented resource and port requirements.

Do not publish npm or stable installers until the owner authorizes the external release action and all gates pass.

## T13 — Production operations and reliability

Implement/document:
- structured logs with request/tenant/project correlation and secret redaction;
- metrics for API, providers, queues, runtime, quota, database and workers;
- health/readiness/liveness probes;
- alert thresholds and operational runbooks;
- database connection pool and migration strategy;
- backup schedules, retention, encryption and restore drills;
- disaster recovery objectives and tested procedures;
- graceful shutdown and rolling upgrade;
- multi-replica correctness and distributed locks/limits;
- TLS and reverse proxy;
- firewall and outbound egress policy;
- capacity planning and resource budgets;
- incident response and security incident playbooks;
- privacy retention and data deletion procedures.

Do not call a local single-node deployment highly available. State the supported deployment topology and failure assumptions precisely.

Acceptance: disposable environment restore drill; restart/recovery drills; multi-replica checks where claimed; dashboards and runbooks; no critical operational gaps hidden.

## T14 — Release engineering and final closure

- Build reproducible versioned artifacts.
- Generate SBOM and verify dependency/license notices.
- Add signed provenance and artifact checksums.
- Verify protected branch/tag rules and least-privilege CI permissions.
- Ensure CI runs build, typecheck, Prisma validation/migration checks, lint, security scans, unit/integration/contract tests, package checks and supported E2E acceptance.
- Produce release notes and migration guide.
- Verify npm package ownership and Trusted Publishing configuration, but do not publish without approval.
- Verify desktop signing/notarization prerequisites, but do not sign with unavailable credentials or fake signatures.
- Create a release candidate and deployment runbook.
- Run the final clean-host install, provider opt-in smoke test, chat, agent task, runtime, backup/restore and upgrade checks.
- Obtain human review for production deployment and external publication.

A release is not complete until the exact commit SHA has green required checks, review approval, documented test evidence, migration/restore evidence, security review and owner release approval.

# 6. Master provider and tooling inventory

Treat this as a discovery/catalog inventory, not a promise that every entry has a free tier, public API, current availability or compatible protocol. Deduplicate repeated names (Requesty, LiteLLM, LocalAI, fal.ai, Replicate, Hugging Face, APIPark, agentgateway, OpenCode Zen) while preserving their multiple roles. Verify official identity and URL before creating an enabled record.

## 6.1 Coding agents and developer clients

Claude Code; Codex CLI; Cline; OpenCode; Qwen Code; Roo Code; Goose; DeepSeek Harness; Crush; Kilo; MiMo Code; OpenClaw; Reasonix; Pi; Hermes; ZCode; Cursor.

## 6.2 Hosted API gateways and aggregators

OpenRouter; Vercel AI Gateway; Cloudflare AI Gateway; Eden AI; Requesty; Portkey; Unify; AI/ML API; CometAPI; OpenCode Zen; Helicone; LiteLLM Cloud; Atlas Cloud; WaveSpeedAI; fal.ai; Replicate; Hugging Face Inference Providers; Nexos.ai; OpenAI-compatible API; DevPass.

## 6.3 Self-hosted gateways and routers

OmniRoute; FreeLLMAPI; LiteLLM; New API; One API; Bifrost; GPT-Load; Portkey Gateway; CLIProxyAPI; 9Router; Manifest; AxonHub; Otari; Plano; Semantic Router; APIPark; AI Proxy; TensorZero; OpenGateLLM; RelayPlane; MCPJungle; agentgateway; OptiLLM; OpenProxyAI; GoModel; Respan Gateway; ThinkWatch; Shepherd Model Gateway; Traceloop Hub; LLM-API-Key-Proxy; YoloRouter; LLMIO; AISIX; NadirClaw; TokenHub; AI Suite; Kaeso; CPA-Manager-Plus; metapi; Claude Code Router; opencodex.

## 6.4 Direct model providers

OpenAI; Anthropic; Google AI; DeepSeek; Mistral AI; xAI; Cohere; AI21 Labs; Z.ai; Moonshot AI; MiniMax; Alibaba Cloud; Baidu AI; Tencent AI; ByteDance; Xiaomi; Reka AI; Upstage; Naver AI; Sarvam AI; Writer; Aleph Alpha; Liquid AI; Inception Labs.

## 6.5 Inference providers

Groq; Cerebras; SambaNova; Together AI; Fireworks AI; DeepInfra; Novita AI; SiliconFlow; Nebius AI; Baseten; FriendliAI; Hyperbolic; Featherless AI; Chutes; NVIDIA NIM; Hugging Face; Cloudflare Workers AI; RunPod; Modal; Lepton AI; Parasail; OVHcloud AI; Scaleway AI.

## 6.6 Cloud AI platforms

Amazon Bedrock; Microsoft Azure AI Foundry; Google Vertex AI; IBM watsonx; Oracle OCI Generative AI; Databricks; Snowflake Cortex; Alibaba Cloud Model Studio; Tencent Cloud; Baidu AI Cloud; Huawei Cloud ModelArts; Yandex Cloud AI Studio; DigitalOcean Gradient AI.

## 6.7 Local model servers

Ollama; LM Studio; LocalAI; vLLM; llama.cpp; Jan; KoboldCpp; Text Generation Inference; MLC LLM; SGLang; Petals.

## 6.8 Image, video and audio providers

fal.ai; Replicate; Runway; Kling AI; Luma AI; Pika; Stability AI; Black Forest Labs; Ideogram; Leonardo AI; Recraft; ElevenLabs; Cartesia; Deepgram; AssemblyAI; Speechmatics; PlayHT; Murf AI; Suno; Udio.

## 6.9 API management and MCP/agent gateways

Kong; Apache APISIX; Tyk; Higress; Envoy; agentgateway; kgateway; MCP Context Forge; APIPark.

## 6.10 Services named in the FreeLLMAPI ecosystem reference

Google; Groq; Cerebras; NVIDIA; Mistral; OpenRouter; GitHub Models; Cohere; Cloudflare; Hugging Face; Z.ai; Ollama; Kilo; Pollinations; LLM7; OVH AI Endpoints; OpenCode Zen; AI Horde; NaraRouter; Aion Labs; Requesty; NavyAI; Agnes AI; Reka; SiliconFlow; Routeway; BazaarLink; AINative Studio.

Names with uncertain identity or current official URL must remain UNVERIFIED until researched. The inventory must retain source attribution and date; do not infer that a README mention proves a live service.

# 7. Provider record and evidence requirements

For each provider, capture:
- official name, legal owner/company and official URL;
- category and subcategory;
- official API documentation URL;
- authentication type and required scopes;
- base URL and region/endpoint variants;
- supported protocols and API versions;
- supported model catalog and modality capabilities;
- BYOK support and credential ownership semantics;
- discovery, health, inference and usage capabilities;
- free-tier classification and evidence;
- published RPM/TPM/RPD/TPD/concurrency and reset window;
- pricing URL, terms URL, privacy/retention URL and data region;
- quota and rate-limit behavior;
- supported client/gateway compatibility;
- terms restrictions on gatewaying/reselling/proxying;
- last verified timestamp, evidence expiry and verification method;
- connector implementation state and test evidence.

A provider may be listed without an API connector. The UI must distinguish:
- DIRECTORY ONLY;
- API DOCUMENTED;
- PRESET AVAILABLE;
- CONNECTION TESTED;
- MODEL DISCOVERY VERIFIED;
- REAL INFERENCE VERIFIED;
- STREAMING VERIFIED;
- PRODUCTION SUPPORTED.

Do not invent a base URL, endpoint, model name, free quota, country, company owner or official website. If uncertain, retain the record with UNVERIFIED fields and a research task.

# 8. Required automated tests and validation

Create test suites despite the older no-test policy; production completion requires behavioral evidence.

Minimum suites:
- unit tests for policy, routing, adapters, billing classification, quotas, token accounting, secret handling and authorization;
- database integration tests for migrations, constraints, transaction behavior, concurrent reservations and recovery;
- provider contract tests with deterministic fixtures and sanitized payloads;
- opt-in live provider smoke tests gated by explicit environment variables and user-owned credentials;
- API integration tests for authentication, scopes, tenant/project isolation, pagination, errors and rate limits;
- streaming tests for partial output, cancellation, disconnect and settlement;
- coding-client protocol tests for Messages and Responses semantics;
- runtime sandbox tests for filesystem, process, network and resource limits;
- agent/workflow tests for scheduling, lease fencing, retry, dead-letter, checkpoint, approval and cancellation;
- CLI/desktop lifecycle tests for install, upgrade, rollback, backup, restore and uninstall;
- web E2E journeys for first run, provider setup, chat, project, agent task, usage and security controls;
- security regression tests for SSRF, path traversal, secret leakage, IDOR, CSRF, XSS, injection and privilege escalation.

Tests must use disposable databases and isolated temporary directories. Never point test cleanup at a real user database or home directory. No real provider credential in fixtures. Live tests must be opt-in and clearly show potential provider charges before running.

Run and record, where present:
- pnpm install --frozen-lockfile;
- pnpm prisma:validate and migration status;
- pnpm typecheck;
- pnpm web:typecheck;
- pnpm api:build;
- pnpm web:build;
- pnpm runtime:typecheck;
- lint/format checks;
- unit, integration, contract and E2E suites;
- pnpm audit and repository secret scan;
- CodeQL and CI workflows;
- CLI and desktop package builds;
- clean-host installation and recovery drills.

Use the actual scripts in package.json; do not invent command names. Add missing scripts deliberately and document them.

# 9. Definition of done

The project is COMPLETE only when all applicable items below are evidenced against a specific release-candidate commit.

## Product
- Core install, first-run, provider connection, model discovery, chat, projects, agents and usage workflows work end-to-end.
- No dead UI controls or fake success states.
- All unsupported features are explicitly labeled and documented.
- All user-provided catalog categories are represented in the searchable directory, with uncertain entries marked unverified.

## Provider and free-first
- Every enabled route has verified connector behavior and current eligibility evidence.
- Unknown, stale, trial and paid offers are blocked from free-only execution.
- No paid fallback can occur.
- Usage and quota are reconciled and attributable.
- Local usage is separate from hosted free usage.

## Security and data
- Tenant/project isolation, credential encryption and rotation, audit, SSRF and runtime isolation are verified.
- Backup and restore work.
- No critical/high unresolved security issue.
- Secrets are absent from logs, browser, artifacts and repository.

## Agents and execution
- Workflows survive restart and recover abandoned tasks.
- Tool grants and approvals are enforced server-side.
- Runtime limits and isolation work.
- A representative project can be built, validated, reviewed and delivered with traceable artifacts.

## Distribution and operations
- Clean-host installation and upgrade are verified on every claimed platform.
- Signing/notarization claims are backed by actual signed artifacts.
- Monitoring, runbooks, backup, restore and rollback are validated.
- CI and required checks are green on the exact release commit.
- SBOM, provenance, license notices and release notes are produced.

## Release governance
- No external publish/deploy without owner approval.
- Stable release is not announced while any critical gate is open.
- All PRs are merged or closed with documented rationale; no branch protection is bypassed.
- Release status and README match the actual product.

# 10. Execution behavior and reporting

Do the work; do not send repetitive status-only messages. At each workstream boundary, write a concise Arabic report with:
- what was actually changed;
- exact commits and files;
- commands run and real outcomes;
- test/CI evidence;
- remaining blockers and risks;
- next workstream.

Maintain the tracker continuously. When a task fails, capture the exact failure and fix it before proceeding if it blocks dependent work. Continue independent work while waiting for genuinely external prerequisites.

At final closure, produce:
- docs/STATUS.md updated to verified state;
- docs/implementation/FINAL-ACCEPTANCE-REPORT.md;
- docs/implementation/KNOWN-LIMITATIONS.md;
- docs/implementation/OPERATIONS-RUNBOOK.md;
- docs/implementation/RELEASE-CHECKLIST.md;
- release candidate commit SHA and PR URL;
- complete test and CI evidence;
- install/upgrade/backup/restore evidence;
- provider/client compatibility matrix;
- explicit list of any unverified or owner-gated external steps.

Never say “100% complete” if any required item is unverified. Use exact labels: VERIFIED, IMPLEMENTED-NOT-VERIFIED, BLOCKED-EXTERNAL, NOT-IN-SCOPE, RELEASE-BLOCKER.

# 11. Start now

Begin with section 3: establish the current baseline. Then execute T1 through T14 in order, updating the tracker and committing each coherent set of changes. Do not stop after producing a plan. Do not publish, deploy, activate paid services, download large model weights or modify live external accounts. Finish every safe repository implementation and validation task that can be completed with the available environment. If an external approval is the only remaining gate, prepare the exact safe release candidate and hand over the required approval with evidence.

**The final objective is a working, secure, supportable production release—not merely a repository that builds.**
