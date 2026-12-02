# Product Expansion Specification — npm, Desktop, and Free Provider Ecosystem

Status: **APPROVED PRODUCT DIRECTION / PARTIAL IMPLEMENTATION**  
Baseline: current `main` pre-release architecture, 2026-12-02.

This document extends the existing repository. It does not replace the current API, web application, PostgreSQL data model, provider gateway, Runtime, or system installer.

## 1. Product outcome

Free Online AI Platform is a self-hosted, local-first AI workspace and provider control plane. It must remain useful with no paid subscription and no mandatory hosted account. Users may connect their own eligible free provider accounts, use local inference, or combine both. The software is open source; model inference, electricity, hardware, network, and third-party services are not guaranteed to be cost-free.

Product identity:
- Display name: **Free Online AI Platform**
- Intended npm distribution: **`free-online-ai-platform`** (not yet published; package ownership and availability must be checked before release)
- CLI executable: **`free-ai`**
- Desktop application: **Free Online AI Platform**
- Existing repository and backend remain the source of truth.

## 2. Distribution targets

### 2.1 System installation (npm CLI is the intended entry point)

The legacy Bash/PowerShell scripts that cloned a moving `main` branch have been removed because they did not provide a verified release installation path. The current `scripts/docker-setup.sh` and `scripts/docker-setup.ps1` remain source-evaluation tools for a repository checkout. After the first stable npm publication, `npm install --global free-online-ai-platform` followed by `free-ai install` is the supported user-facing installation path. The CLI must consume versioned release archives, verify checksum and manifest identity, and preserve existing data on upgrades/uninstall unless the user explicitly requests destructive removal.

### 2.2 NPM CLI package (initial source implementation added; publication pending)

A small cross-platform bootstrap/management package now exists under `packages/cli`. It is designed to be published separately from the private root monorepo. It is not the whole server compressed into npm and must not silently install a Docker daemon or run privileged commands.

Required package contract:
- Package: `free-online-ai-platform`
- Binary: `free-ai`
- Install: `npm install --global free-online-ai-platform`
- One-shot: `npx free-online-ai-platform --help`
- Initial implemented commands: `install`, `start`, `stop`, `restart`, `status`, `doctor`, `logs`, `backup`, `config`, `url`, `update`, `uninstall`, `version`, `help`.
- Planned future commands: `restore`, `providers`, and `models`; these are not exposed by the current CLI.
- Support Windows PowerShell, macOS, and Linux; detect unsupported shells/architectures clearly.
- Resolve install root independently of current working directory and symlinks.
- Use pinned, signed release manifests and SHA-256 (plus signature/provenance verification when available); never execute an unverified downloaded script.
- Make install/update idempotent, transactional, resumable, and rollback-capable.
- Never overwrite user configuration, provider credentials, databases, or model files without explicit consent.
- Do not require Node.js for the installed platform to keep running; Node is only required for the npm CLI bootstrap.
- Publish only from a tagged release through protected CI with npm provenance and an SBOM; the current source workflow is configured but has not yet published a release or npm package.

The CLI downloads only a published stable GitHub release archive and checks its SHA-256 checksum. It refuses to install a moving `main` branch and refuses to overwrite an existing installation. Release-archive updates remain blocked until transactional migration and rollback support is implemented. The CLI package has no runtime npm dependencies. Keep the root monorepo package private. See [npm CLI distribution](NPM-CLI.md).

### 2.3 Desktop application (new)

**Implementation decision: Electron.** The initial desktop shell is implemented with Electron and `electron-builder` under `apps/desktop`. This reuses the existing web console and TypeScript/Node lifecycle tooling without creating a second UI. Tauri 2 remains a possible later optimization if measured memory, package-size or native integration requirements justify a migration; it is not the current implementation.

Target artifacts:
- Windows: signed `.msi` and/or `.exe` installer, x64 and arm64 where dependencies permit.
- macOS: signed/notarized `.dmg` and `.app`, Apple Silicon and Intel while supported.
- Linux: `.AppImage`, `.deb`, and `.rpm` where CI runners and dependency matrix permit.

Desktop requirements:
- First-run setup wizard and environment preflight.
- Start/stop/restart/status for the local platform without requiring users to type commands.
- Embedded web console or shared UI, not a forked second product UI.
- Local API lifecycle supervision, readiness checks, logs, crash recovery, and clean shutdown.
- Provider/key vault using OS credential storage (Windows Credential Manager, macOS Keychain, Linux Secret Service); encrypted fallback only with explicit user-controlled master key.
- System tray, notifications, deep links, safe auto-update, diagnostics export with secrets redacted.
- Offline mode for local models and local projects.
- No remote telemetry by default; opt-in, documented, minimal, and disableable.
- No silent port exposure, firewall changes, privilege escalation, or automatic account creation.
- Signed release artifacts and update rollback.

The first desktop release may use the existing Docker Compose runtime if Docker Desktop/Engine is present. The UX must clearly explain that prerequisite. A later bundled local runtime may remove that prerequisite, but it must be designed and tested rather than implied by a desktop wrapper.

## 3. Provider and model ecosystem

### 3.1 Adapter strategy

Keep the existing `ProviderAdapterRegistry` and `UnifiedGatewayService` as the single provider execution path. Add provider-specific adapters only when protocol, authentication, request shape, streaming, usage, and error semantics require them. Do not create a second router inside the desktop or npm CLI.

Initial adapter families:
1. OpenAI-compatible HTTPS gateways (existing adapter; compatibility must be tested per vendor). NVIDIA NIM, xAI/Grok, Google AI Studio's compatibility layer and Cloudflare Workers AI now have connection presets; this is not full native protocol parity.
2. Google Gemini native API.
3. Anthropic-compatible API only when a user-supplied credential and billing policy allow it; do not classify it as free by default.
4. Cohere native API for supported chat/embed/rerank operations.
5. Cloudflare Workers AI native API.
6. Ollama local API.
7. LM Studio local OpenAI-compatible API.
8. llama.cpp server.
9. vLLM OpenAI-compatible server.
10. Additional community adapters behind the same interface and documented protocol verification.

Provider presets are metadata, not proof of a free tier. A provider may change its prices, limits, models, privacy terms, or availability without notice.

### 3.2 Free eligibility and trust metadata

Every provider/model offer must record:
- `billingClass`: `FREE_PERMANENT`, `FREE_LIMITED`, `TRIAL_CREDIT`, `PAID`, `SELF_HOSTED`, `UNKNOWN`.
- Account/card prerequisites and regional availability.
- RPM, TPM, RPD, TPD, concurrency, context/output caps where published.
- Reset window and timezone where published.
- Supported modalities, streaming, tools, JSON/structured output, embeddings, reranking.
- Data retention/training policy, region, and privacy classification.
- Official pricing, limits, privacy and model-catalog URLs.
- `verifiedAt`, `expiresAt`, evidence source, and verification status.

Unknown or stale pricing/terms must never be silently treated as free. A stale free-tier record is downgraded to `UNKNOWN` until reverified. Users can explicitly opt into a trial or paid provider, but the default free-only policy blocks it.

### 3.3 Key vault and account boundaries

- Encrypt API keys at rest with envelope encryption and key versioning.
- Never return raw secrets after write; redact logs, traces, errors, diagnostics, and exports.
- Support multiple user-owned keys/accounts per provider where the provider terms allow it.
- Track each key/account's own quota and rate limits independently.
- Key selection may fail over only among credentials the user is authorized to use and within the relevant account/provider terms.
- Never rotate keys to evade per-account rate limits, quotas, identity checks, trial restrictions, or provider enforcement.
- Provide explicit key test, revoke, disable, last-used, and health states.
- Keep tenant/project isolation and audit events for every credential mutation and provider execution.

### 3.4 Quota-aware routing

The scheduler should score eligible routes using:
- free eligibility and current remaining quota;
- task capability/modality fit;
- context and output capacity;
- latency, reliability, region, and privacy;
- rate-limit cooldown and retry-after;
- user priority and project policy;
- local hardware availability and estimated resource cost.

Required behavior:
- Reserve quota atomically before dispatch; settle actual usage after response.
- Respect provider Retry-After and documented reset windows.
- Circuit-break unhealthy providers and recover gradually.
- Idempotency keys prevent duplicate execution during retries.
- Fail over only when the request is safe to retry and no partial result/side effect has occurred.
- Streaming and tool calls must preserve cancellation, backpressure, and audit context.
- Expose why a provider was selected or skipped.
- Never promise a particular number of tokens from third-party free tiers.

## 4. The “100 trillion tokens” target — honest accounting model

100 trillion tokens is a long-horizon aggregate ambition, not a guaranteed free quota or a promise of unlimited inference.

The product must display three separate ledgers:
1. **Verified hosted free usage** — actual token usage accepted by providers under verified free terms.
2. **Local inference usage** — actual tokens processed on user-owned hardware; report model, device, duration, and resource estimate. This is not a provider-issued free quota.
3. **Trial/promotional/paid usage** — shown separately and excluded from the free total.

Do not add requests, characters, estimated tokens, local tokens, paid tokens, or promotional credits into one misleading number. Display measured tokens only when provider usage is returned; otherwise label estimates as estimates. The dashboard may show progress toward a 100T aggregate target but must never imply that the target is funded, available, or guaranteed.

The product must not scrape private accounts, automate creation of accounts, share credentials between users, bypass CAPTCHAs, evade provider rate limits, or disguise traffic to obtain extra quotas.

## 5. Local inference and hardware

Support local providers without mandatory cloud keys:
- Ollama
- LM Studio
- llama.cpp server
- vLLM (Linux/CUDA or supported accelerator environments)

Provide hardware discovery and user-visible estimates for memory, model size, context, quantization, and expected performance. Never download large models automatically without showing model size, storage requirement, license, and explicit user approval. Model licenses must be checked independently of platform license.

## 6. Unified product experience

The web and desktop interfaces should share the same API contracts and design system. The NPM CLI should manage lifecycle and expose automation commands; an SDK should let developers call the same gateway from Node.js/TypeScript without copying credentials into source files.

Core user flows:
1. Install platform by system installer, npm CLI, or desktop installer.
2. Complete local first-run and owner bootstrap.
3. Add one or more cloud provider accounts or local inference endpoints.
4. Verify model catalog, free status, privacy, and quotas.
5. Select automatic routing or pin a provider/model.
6. Run chat, coding, embeddings, image/audio tasks only where the chosen adapter supports them.
7. Inspect usage, quota, latency, errors, and routing explanations.
8. Export/backup configuration without exposing secrets; restore with explicit key handling.

### 6.1 Chat and conversation workspace (not implemented in current mainline)

The platform requires a first-class Chat/Conversations workspace shared by web and desktop. The current project page only sends a one-shot project AI request; there is no durable multi-turn conversation model or Chat navigation route.

Required domain behavior:
- Conversation ownership and scope: tenant, user, optional project, optional workspace, and explicit participants.
- Durable messages/turns with role, content blocks, model/provider/credential attribution, request ID, token usage, status, error, timestamps, and parent/branch relationships.
- Streaming response persistence, interrupted-turn recovery, cancellation, retries, and idempotency.
- Edit/resend with immutable revisions; branch/fork from a prior message without mutating the original history.
- Attachments/artifacts with quarantine, type/size limits, checksum, and project permissions.
- Conversation summaries and memory with explicit user controls, provenance, retention, deletion, and strict project/tenant isolation.
- Search, pin/archive, export, delete, and restore; deletion must cascade or cryptographically erase derived indexes/memory according to the retention policy.
- Model/agent selection, auto-routing, context-budget visibility, quota preflight, actual usage display, and provider attribution.
- Tool/agent actions must be represented as governed workflow steps with explicit approval and audit evidence, not hidden inside assistant text.

Required UI:
- Chat history sidebar, project-scoped conversations, new chat, rename, archive, search, export, and delete.
- Message composer with model/agent selector, attachments, streaming status, stop/regenerate/edit controls, and copy/export.
- Clear routing explanation and per-turn token/quota/cost classification.
- Web and Electron must use the same API contracts; renderer code never receives provider credentials.

The first implementation must add schema, migrations, tenant/user/project authorization, API contracts, conversation services, UI routes, and durable usage attribution as one coherent vertical slice. Do not claim ChatGPT-style conversation parity until persistence, streaming, recovery, permissions, and clean-browser acceptance are demonstrated.

### 6.2 Project lifecycle and general-purpose coding work

A project must progress through explicit intake, requirement clarification, architecture selection, stack/language detection, plan, workspace creation, implementation, review, delivery, pause, archive, reopen, and deletion/retention states. The current repository has project/task/context foundations but does not yet prove this end-to-end lifecycle.

The system must detect the repository's actual languages, frameworks, build tools, package managers, databases, deployment target, and test/validation commands from project evidence. It must not assume JavaScript or execute untrusted code on the host. Agent plans and execution must be bounded by project permissions, provider quota, runtime capability, resource budget, and user approval.

## 7. Security and production gates

- Threat model for local daemon, desktop bridge, npm installer, provider credentials, plugin/adapter packages, and update channel.
- SSRF protections for provider base URLs; strict DNS/IP validation, redirect controls, private-network allowlist for local endpoints only, and DNS rebinding defenses.
- Signed release manifest, checksum, provenance, SBOM, dependency audit, malware scanning, and reproducible build checks.
- Tauri capability allowlist; no arbitrary shell execution from web content.
- Local API bound to loopback with origin/CSRF protection and per-install authentication.
- Provider secrets never sent to desktop renderer or browser localStorage.
- Sandboxed Runtime remains separate from provider gateway and must have its own OS support matrix.
- Backups, restore drills, schema migration rollback, and upgrade tests.
- No stable release claim until real provider inference and clean-host Windows/macOS/Linux acceptance pass.

## 8. Implementation sequence and acceptance criteria

### Phase A — contracts and baseline
- Keep the current repository as the single source of truth.
- Define provider metadata, quota, key/account, usage ledger, and routing reason contracts.
- Add migration and backward-compatibility verification.
- Record provider evidence and verification expiry.

### Phase B — npm CLI and SDK
- Publishable package manifests, CLI entrypoint, cross-platform command dispatch, SDK, release download verification.
- CI build, package-integrity, and platform syntax checks on Linux, Windows, and macOS; do not claim behavioral acceptance without an approved replacement verification process.
- `npm pack --dry-run`, package contents audit, no secrets, no private workspace dependency.
- Manually verify global install, npx invocation, upgrade, rollback, uninstall, and interrupted-download recovery on disposable hosts; record exact platform/version evidence without adding automated test files to the repository.

### Phase C — provider coverage
- Add native adapters incrementally with documented protocol fixtures and explicitly authorized real-provider validation.
- Implement quota reservation/settlement, key health, cooldown, safe failover, and free-policy enforcement.
- Manually verify that stale metadata and unknown pricing are blocked; record provider evidence and observed policy outcomes.

### Phase D — desktop shell
- Tauri 2 proof of concept, shared web UI, lifecycle bridge, keychain integration.
- Perform documented manual launch, lifecycle, update, and recovery acceptance on actual Windows, macOS, and Linux hosts; retain release evidence outside the source test tree.
- Produce signed platform-specific packages and update rollback.

### Phase E — production readiness
- Documented authenticated browser and desktop journey acceptance on clean hosts.
- Provider reliability and quota acceptance under controlled load, with results and limitations recorded.
- OS support matrix, SBOM, provenance, signed releases, recovery drills, threat-model sign-off.
- Only then publish stable 1.0.

## 9. Explicit non-goals

- No fabricated unlimited quota or guaranteed 100T provider allocation.
- No paid inference hidden inside a “free” route.
- No quota evasion or account farming.
- No secrets in source code, browser storage, CLI history, logs, or crash dumps.
- No claim that a generic OpenAI-compatible adapter is a native integration for every provider.
- No production-ready badge until the release gates have evidence.


## 10. Coding-agent client gateways

Claude Code and Codex are external client applications, not model providers. Integrate them through separately implemented Anthropic Messages and OpenAI Responses compatibility endpoints. Do not treat the current OpenAI Chat Completions adapter as sufficient. See [Coding-agent client compatibility](integrations/CODING-AGENT-CLIENTS.md). This remains a design requirement until protocol-level implementation and client-version acceptance evidence are complete.
