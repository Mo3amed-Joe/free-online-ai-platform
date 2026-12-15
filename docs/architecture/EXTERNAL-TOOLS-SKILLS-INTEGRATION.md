# External Tools, Skills, and Agent Integrations

Status: **Approved implementation specification; implementation and production acceptance are pending.**
Branch: `feat/external-tools-skills-integration`
Architecture: modular monolith control plane + separately bounded Linux execution Runtime.

This document is the source of truth for integrating the ten reviewed external projects. The immutable upstream snapshot and first-pass compatibility findings are in [External Tools — Upstream Source Review Register](../integrations/EXTERNAL-TOOLS-SOURCE-REVIEW.md). It does not claim that any third-party project is installed, verified, or production-ready.

## 1. Goals and non-goals

### Goals
- Integrate external skills, MCP servers, CLI tools, desktop applications, and agent clients through one governed control plane.
- Reuse the existing Agent, AgentVersion, Workflow, WorkflowRun, ProjectWorkspace, RuntimeDevice, RuntimeJob, provider gateway, Secret Vault, permission, audit, and outbox foundations.
- Keep tool discovery, installation, approval, execution, evaluation, and removal as distinct lifecycle operations.
- Make every external integration tenant/project scoped, version-pinned, auditable, disableable, and reversible.
- Support offline/static catalog review without downloading packages or executing third-party code.
- Preserve Free-Only and privacy policy for all model calls. Tool integrations do not grant model-provider access or change model cost classification.

### Non-goals
- No second agent registry, workflow engine, provider gateway, permission engine, secrets store, or audit system.
- No automatic execution of install scripts, package lifecycle scripts, MCP server commands, downloaded binaries, Blender scripts, or shell commands.
- No silent paid model fallback, shared third-party credentials, quota circumvention, or automatic account creation.
- No claim that a GitHub README, catalog entry, health check, or successful installation proves production readiness.

## 2. Current repository baseline and hard blockers

The current repository already has:
- A modular-monolith API and web console.
- Tenant/project authorization and audit foundations.
- Agent definitions, immutable versions, capability declarations, allowed-tool declarations, and evaluation history.
- Versioned workflows, persisted runs, approval checkpoints, and database-backed leases/fencing.
- A separate Linux Runtime with paired devices, project grants, workspace operations, and approved Bubblewrap process execution.
- A central provider gateway and encrypted server-side credentials.
- An outbox table and integration contracts.

The current repository does **not** yet provide:
- A complete server-enforced delegated Tool Grant and Runtime tool bridge.
- A general-purpose MCP server registry/client execution plane with policy enforcement.
- A governed skill package catalog, package provenance and installation lifecycle.
- A durable worker dispatcher/recovery service and complete multi-step tool execution.
- Complete runtime cancellation/checkpoint propagation for arbitrary external tools.
- End-to-end automated acceptance evidence for the current release.

Therefore all external tool execution remains blocked until the Runtime bridge and server-side grants are implemented and accepted. Do not remove the existing rejection of tool-declaring agents as a shortcut.

## 3. Integration taxonomy

Every integration is assigned exactly one primary type. A project may expose multiple typed capabilities from one installed package, but it must not be represented as a model provider unless it actually performs inference.

| Type | Meaning | Execution location |
|---|---|---|
| SKILL | Versioned instruction/workflow package for an agent | Agent context; no implicit process execution |
| MCP_SERVER | Tool/resource/prompt server using a declared MCP transport | Isolated Runtime |
| CLI_TOOL | Explicit executable and argument contract | Isolated Runtime |
| TOOL_CATALOG | Catalog/installer for independently reviewed tools; never trusted to install automatically | Metadata catalog only; selected tools get their own Runtime manifests |
| CONTEXT_ADAPTER | Context transformation or retrieval adapter | Agent context boundary; no memory authority |
| DESKTOP_CONNECTOR | Adapter to a user-installed desktop application | Isolated Runtime or local paired desktop bridge |
| AGENT_CLIENT | External agent interface/client | External process; platform remains control plane |
| REVIEW_CONNECTOR | External plan/diff review interface | Optional review surface; platform remains approval authority |
| RESEARCH_CONNECTOR | Read-only source retrieval with provenance | Isolated Runtime or approved remote adapter |
| DESIGN_ASSET | Static design tokens, templates, or reference documents | Project artifact store |
| WORKFLOW_TEMPLATE | Reviewed workflow definition or skill sequence | Existing Workflow engine |

## 4. Canonical integration lifecycle

`DISCOVERED -> SOURCE_REVIEW -> SECURITY_REVIEW -> LICENSE_REVIEW -> COMPATIBILITY_REVIEW -> APPROVED -> STAGED -> INSTALLED -> CONFIGURED -> VERIFIED -> ENABLED`

Other states: `REJECTED`, `BLOCKED`, `DEGRADED`, `DISABLED`, `QUARANTINED`, `REMOVED`.

Rules:
- Discovery and review are metadata-only and must not execute package code.
- Approval does not install a package.
- Installation does not enable an integration.
- Verification requires capability-specific tests and a recorded evidence bundle.
- Enablement requires explicit authorized user action and a scoped grant.
- A failed signature/hash, changed source, revoked license approval, security finding, or policy violation quarantines the affected version.
- Disablement blocks new calls immediately and requests cancellation of active calls where supported.
- Removal revokes grants, removes staged executables/artifacts according to retention policy, and preserves audit history.
- No integration can grant itself permissions or update its own approved version.

## 5. Canonical manifest contract

A versioned manifest must be validated with shared Zod contracts before persistence.

Required fields:
- `schemaVersion`
- `integrationId` (stable namespaced identifier)
- `displayName`
- `integrationType`
- `publisher`
- `source.repositoryUrl`
- `source.commitSha` or immutable release identifier
- `source.archiveSha256` for downloaded archives
- `version`
- `license.spdxId` or `UNVERIFIED`
- `license.reviewedAt` and reviewer/evidence reference
- `compatibility.os`, `runtime`, `nodeRange`, `pythonRange`, and protocol versions as applicable
- `capabilities[]`
- `entrypoints[]` with executable identity and argument schema
- `permissions[]` with scope, risk, and approval mode
- `network.egress[]` with exact host/protocol/port policy; default deny
- `secrets[]` containing references only, never secret values
- `resources` with CPU, memory, disk, wall-clock, process and output limits
- `dataHandling` with data classes, retention, telemetry, and external destinations
- `verification` with test plan, results, timestamp, verifier, and evidence digest

Unknown or missing security-critical fields fail closed. Never infer a license from repository visibility or a README badge. SPDX identifiers must be checked against the actual pinned revision and all bundled assets/dependencies.

## 6. Permission and execution model

### Risk tiers
- `R0_STATIC_READ`: read reviewed static skills/design assets; no process, network, or secret access.
- `R1_PROJECT_READ`: read only explicitly granted project files.
- `R2_PROJECT_WRITE`: write only assigned workspace paths; approval required for overwrite/delete.
- `R3_LOCAL_PROCESS`: run a pinned executable with schema-validated arguments, no network by default, strict resource limits, and per-job approval.
- `R4_NETWORK`: exact destination allowlist, egress proxy, DNS/IP pinning, redirect restrictions, and explicit approval.
- `R5_SENSITIVE`: secrets, deployment, payments, external messaging, account administration, or destructive actions; explicit human approval and dedicated grants. These actions are not granted by this integration program.

A Tool Grant is server-issued and binds:
- tenant, project, actor, agent ID and immutable agent version;
- integration ID and exact approved version/digest;
- tool/capability ID;
- allowed input schema and bounded output schema;
- workspace scope and permitted file operations;
- network destinations, if any;
- risk tier, approval policy, expiration, call budget and resource limits;
- revocation state and audit correlation.

The Runtime independently intersects server grants with local administrator policy. No user/agent prompt, skill text, tool output, repository content, or MCP response can widen a grant.

### Runtime bridge requirements
- Add a typed, allowlisted tool-job envelope; never accept arbitrary shell strings as tool identity.
- Resolve executable paths from a locally provisioned immutable allowlist.
- Use Bubblewrap/prlimit and a dedicated unprivileged OS identity; refuse root execution.
- Default to no network and no host mounts, Docker socket, home directory, or credential files.
- Use short-lived, single-job credentials only where strictly required; never expose provider secrets to tool containers.
- Enforce request/response byte limits, CPU/RAM/PID/disk/time limits, cancellation, process-group cleanup, and output redaction.
- Scan artifacts before promoting them from quarantine to project storage.
- Persist execution provenance: tool digest, arguments schema version, grant ID, runtime identity, image/profile, timestamps, exit status, resource use, output hashes, and approval record.

## 7. Canonical placement in the existing architecture

| Existing component | Responsibility after integration |
|---|---|
| Layer 01 Platform Core | Identity, tenant/project permissions, audit, secret references |
| Layer 02 Project Management | Project artifacts, workspaces, tasks, reviews |
| Layer 03 Agent Ecosystem | Agent capability declarations and skill bindings |
| Layer 04 Model Intelligence | No third-party tool execution; model selection/evaluation remains separate |
| Layer 05 Provider Gateway | All model inference; external tools cannot bypass it |
| Layer 06 Execution Engine | Tool Registry, grants, Runtime jobs, sandbox profiles, artifact quarantine |
| Layer 07 Workflow Orchestration | Approval-aware tool steps, retries, checkpoints, typed handoffs |
| Web Console | Catalog, review, install/enable controls, grants, health, audit, disable/rollback |

Do not add a separate orchestration runtime for Orca or a second project/chat workspace for T3 Code.

## 8. Ten-project integration decisions

These are integration strategies, not claims that source repositories have passed verification. Each upstream must be pinned to a reviewed commit/release before staging.

| Project | Proposed type | Initial treatment | Platform integration |
|---|---|---|---|
| VoltAgent/awesome-design-md | DESIGN_ASSET | Curated static references only | Design asset catalog; per-project selection; license and attribution per included file |
| kajisho5/ffmpeg-skill | SKILL + CLI_TOOL/MCP_SERVER only if verified | Review exact canonical repository, publisher, install method, tool list, license, and digest; no guessed package command | Media capability pack using existing Runtime; FFmpeg binary separately detected and allowlisted |
| arjun988/blender-skills | SKILL + DESKTOP_CONNECTOR/MCP_SERVER only if verified | Static skill review first; no automatic Blender install or background script | Blender connector and project-scoped artifact workflow |
| mvanhorn/last30days-skill | RESEARCH_CONNECTOR/SKILL | Read-only source review; source APIs and credentials optional and user-owned | Research agent capability with URL/date/source provenance and strict egress allowlist |
| obra/superpowers | SKILL/WORKFLOW_TEMPLATE | Curate compatible skill definitions; do not install a second orchestrator | Existing Agent Skills and Workflow engine |
| backnotprop/plannotator | REVIEW_CONNECTOR/AGENT_CLIENT | External review UI evaluated behind an adapter | Platform remains source of truth for approval and audit; Plannotator cannot authorize actions |
| mksglu/context-mode | CONTEXT_ADAPTER/MCP_SERVER | Compatibility blocked until supported Node range and protocol are verified | Agent context adapter only; cannot replace project memory or data-retention policy |
| HKUDS/CLI-Anything | CLI_TOOL_CATALOG | Metadata-only catalog research; no auto-install/Hub trust | Individually reviewed tool packages through staged Runtime install |
| stablyai/orca | AGENT_CLIENT | No embedded orchestrator | Optional external client integration only if stable documented API/protocol and security model are proven |
| pingdotgg/t3code | AGENT_CLIENT/DESKTOP_CLIENT | No second platform workspace or orchestration plane | Optional client interoperability; no duplicated project, agent, permission, or workflow authority |

### Source identity and first-pass upstream findings
The canonical FFmpeg source is confirmed as `https://github.com/kajisho5/ffmpeg-skill`; its exact mainline commit is pinned in the source review register. Do not substitute the similarly named `dqfront/kajisho5-ffmpeg-skill` fork. Immutable pinning is recorded, while release artifact hashes and package provenance remain pending.

First-pass findings from the upstream repositories (not a completed legal/security approval):
- `awesome-design-md`: repository declares MIT. Treat every included design file as a separate asset for attribution, provenance, brand/trademark, and third-party-content review; do not scrape/copy all files blindly.
- `ffmpeg-skill`: repository declares MIT, provides a local Agent Skill and MCP interface, and invokes FFmpeg as a separate executable. FFmpeg's own build license is independent: GPL components and `--enable-nonfree` builds change redistribution/commercial constraints. The upstream README currently describes a changing tool count; consume its pinned machine-readable tool contract rather than hardcoding a count. The published install route is `npx ffmpeg-skill`; it is not permission to execute it during discovery.
- `blender-skills`: repository declares MIT and its skills expect Blender plus a Blender MCP/add-on connection. Stage skill text only after review; do not install Blender, enable add-ons, or launch scripts automatically.
- `last30days-skill`: repository declares MIT and documents Python 3.12+, yt-dlp, and ScrapeCreators API usage for some source coverage. The previously reported user environment has Python 3.11.13, so this must not run in the base Runtime. It needs an isolated compatible environment and a source-by-source egress/API-cost review. Do not inherit arbitrary shell API keys for reranking; provider use must go through the platform gateway or remain disabled.
- `superpowers`: repository declares MIT. Its optional visual companion can load a remote logo/telemetry signal; disable that optional feature in platform-managed use and preserve its attribution.
- `plannotator`: repository states dual Apache-2.0/MIT licensing. Keep it as an optional review surface; approval authority and audit remain in Free AI.
- `context-mode`: current package metadata reports version 2.2.20, Node.js `>=24.15.0`, and Elastic License 2.0. The platform baseline is Node.js >=22, so it is incompatible with the current baseline. ELv2 also restricts offering the software as a hosted/managed service that provides a substantial part of its functionality. Keep it blocked from bundled/managed-service distribution pending a specific legal review; a separately user-operated local component is a different deployment model but still requires review.
- `CLI-Anything`: repository declares Apache-2.0. CLI-Hub installs and launches many separate CLIs; review the manager and every selected/generated harness independently. A harness may carry upstream target-software dependencies and license obligations not covered by the generator's Apache license.
- `Orca`: repository declares MIT, but describes a substantial external agent control plane (including Slack/Linear/GitHub and remote hosts) and links to privacy/telemetry documentation. It is not a core dependency; any optional client evaluation must review outbound data flows and disable/opt out of telemetry where supported.
- `T3 Code`: repository declares MIT for source, but explicitly reserves its name, wordmark, logos, icons, and trade dress. Any interoperability must use Free AI branding and must not imply affiliation or endorsement. It is an external coding-agent control plane that expects already installed/authenticated agents, so it must not replace the platform gateway or project authority.

The same exact-repository check applies to all ten projects, including redirects, archived status, publisher identity, default branch, nested licenses, dependencies, and release provenance. The recorded commits are review snapshots, not permanent authorization to track upstream changes. No manifest may advance beyond `DISCOVERED` until the required evidence is attached.

## 9. Compatibility and version policy

- Pin immutable commit SHA or signed release tag; never track `main`, `latest`, or mutable install scripts in production.
- Record supported Node/Python/OS/architecture and MCP protocol versions.
- The repository baseline requires Node.js >=22. A dependency requiring Node 24+ is incompatible until the platform deliberately updates its engine policy and CI matrix; do not upgrade the entire platform to accommodate one plugin.
- Run package installation in a disposable staging environment with lifecycle scripts disabled initially; inspect scripts and dependency graph before any controlled build.
- Use SBOM, vulnerability scanning, license scanning, provenance verification, and checksums.
- Separate platform code dependencies from optional tool dependencies; optional tools must not break API/web startup.
- Set explicit maintenance status and supported-version windows. Unmaintained or abandoned integrations are disabled by default.

## 10. Data, privacy, and network policy

- Treat external tool prompts, outputs, logs, telemetry, and source content as untrusted.
- Classify project files before allowing a connector to read them.
- No connector may transmit project data to an external service unless the user sees the destination and approves the applicable data scope.
- Secrets are referenced through the existing Secret Vault and injected only into a specific approved job; secret values never enter skill files, manifests, prompts, browser code, logs, or artifacts.
- Research connectors must record source URL, retrieval time, publisher, and content hash where legally permitted.
- Deny private, loopback, link-local, metadata, and internal network destinations by default; enforce DNS rebinding and redirect protections at connection time.
- User-owned accounts and API keys only. Paid/unknown model routes remain blocked by Free-Only policy unless an authorized project policy explicitly allows them.

## 11. UI scope

Add an External Tools workspace under the existing integration/navigation system, not a separate application.

Required views:
1. Catalog: search/filter by type, capability, publisher, license state, compatibility, risk, and verification.
2. Integration detail: source revision, license, dependencies, permissions, data path, resource envelope, security findings, verification evidence.
3. Lifecycle: discovered/reviewed/approved/staged/installed/configured/verified/enabled states.
4. Permissions: per-tenant/project/agent/version grants and expiry/revocation.
5. Operations: health, last invocation, failure rate, resource consumption, disable/quarantine/rollback.
6. Audit: who approved, installed, enabled, invoked, changed, revoked, and removed each version.

Every status must be explicit. A catalog listing is never represented as connected or verified.

## 12. Implementation sequence and gates

### Phase 0 — source and repository verification
- Confirm canonical repository URL, owner, default branch, immutable revision, release activity, license file, notices, dependencies, install scripts, network behavior, and supported protocols for all ten projects.
- Record source evidence and review date.
- Resolve the FFmpeg repository identity before any inclusion.
- Exit: ten source dossiers complete; rejected/unknown projects remain blocked.

### Phase 1 — shared contracts and metadata catalog
- Add Zod manifest and capability contracts under shared contracts.
- Add catalog persistence with tenant/global scope and immutable versions.
- Add review evidence, provenance digest, license state, and lifecycle state.
- Add read-only API endpoints and catalog UI.
- Exit: schema migration validates; cross-tenant isolation and unknown-field fail-closed checks pass.

### Phase 2 — grants and isolated execution bridge
- Add server-side grant creation, narrowing, expiry, revocation, and approval checks.
- Add typed Runtime tool-job protocol and handler registry.
- Add local Runtime policy intersection, no-network default, resource limits, cancellation, artifact quarantine, and audit correlation.
- Keep tool-declaring agents rejected until this phase is complete and accepted.
- Exit: out-of-grant calls fail; approval silence pauses; tenant boundary tests pass; root and unsandboxed execution fail closed.

### Phase 3 — first-party integration adapters
- Add static Design Asset and Skill readers first (R0).
- Add FFmpeg and Blender only after exact source, executable, licensing, and sandbox review (R3).
- Add research connector with exact egress allowlist and provenance (R4).
- Add context adapter and review connector without changing memory/approval authority.
- Exit: each integration has contract, security, compatibility, disable, and rollback evidence.

### Phase 4 — workflow and agent binding
- Add typed TOOL step with schema validation, grant resolution, approval checkpoint, bounded retries, cancellation, and persisted result.
- Add skill selection to immutable agent versions and evaluation.
- Add typed artifact handoffs and independent review.
- Exit: agent cannot self-grant, change its version, or bypass the gateway; multi-replica cancellation and lease/fencing checks pass.

### Phase 5 — optional external clients
- Evaluate Plannotator, Orca, and T3 Code interoperability separately.
- No embedded second orchestration or workspace authority.
- Exit: documented supported protocol, threat model, least-privilege auth, and clean disable path.

### Phase 6 — production acceptance
- Full migration/backup/restore and rollback rehearsal.
- CI, static analysis, dependency/license/SBOM/provenance checks.
- Runtime sandbox, SSRF, DNS rebinding, path traversal, symlink, secret leakage, tenant isolation, approval bypass, cancellation, resource exhaustion, malformed MCP output, and artifact scanning tests.
- Multi-replica queue/lease/recovery/fairness tests.
- Live opt-in smoke tests only with user-owned accounts and explicitly approved destinations.
- Operator runbook, incident response, monitoring, version pinning, quarantine, and rollback.
- Exit: signed evidence bundle, human code review, release approval, and updated release status. Until all criteria pass, release remains PRE-RELEASE.

## 13. Acceptance criteria

Production enablement is blocked unless all apply:
- [ ] Every enabled version has immutable source revision, digest, license decision, SBOM, and provenance record.
- [ ] Every capability has a validated input/output schema and declared risk tier.
- [ ] No arbitrary shell command or unbounded argument string can be submitted as a tool call.
- [ ] All calls require a valid, unexpired, revocable server grant and local Runtime policy approval.
- [ ] Approval silence never authorizes execution.
- [ ] Network access is denied unless exact destinations are approved and enforced.
- [ ] Secrets never appear in agent context, logs, process arguments, or artifacts.
- [ ] Runtime executes unprivileged in the sandbox and enforces CPU/RAM/PID/disk/time/output limits.
- [ ] Cancellation terminates the real process and cleans up descendants.
- [ ] Tenant/project isolation is verified across API, catalog, grants, jobs, artifacts, and audit.
- [ ] Tool outputs are treated as untrusted and scanned before artifact promotion.
- [ ] Every call is correlated to tenant, project, user, agent version, workflow run, grant, integration digest, Runtime job, and result.
- [ ] Disable/quarantine/revoke/rollback are tested and auditable.
- [ ] Provider inference continues exclusively through the central Provider Gateway and Free-Only policy.
- [ ] Live smoke tests, backup/restore, operational monitoring, and human release review are complete.

## 14. Release communication rule

Until the production acceptance gate is complete, public documentation must say **planned**, **experimental**, or **verified in staging** as appropriate. Do not say “integrated”, “secure”, “production-ready”, or “supported” based only on code presence, static analysis, or an upstream project's own claims.
