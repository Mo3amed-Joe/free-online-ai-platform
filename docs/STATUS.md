# Free Online AI Platform — Release Status

Last reviewed: 2 December 2026  
Main baseline: `be97c51f70378f327ecfb871221834c6b1122b65` (PR #47 squash merge; includes PR #45)  
Product: **Free Online AI Platform**  
npm package: `free-online-ai-platform` (not published; registry ownership is not yet verified)  
CLI executable: `free-ai`  
Copyright: **Copyright 2026 Mr. Joe**  
License: Apache-2.0  
Release state: **PRE-RELEASE — NO STABLE TAG, npm PACKAGE OR PRODUCTION CERTIFICATION**.

## Release decision

Do not advertise this repository as production-ready or publish a stable release yet. PR #45 has been merged, and its PR-head CI, CodeQL, dependency audit, and Windows/macOS/Linux desktop packaging jobs passed. Those checks are build, configuration, syntax, static-analysis, dependency and packaging checks; they are not end-to-end acceptance evidence for a real installation, provider inference, quotas, agent execution, data recovery or signed installers.

## Current verified implementation

- Node.js/TypeScript API, browser console, PostgreSQL/Prisma persistence and ordered schema migrations.
- First-owner setup, server-managed sessions, tenant/project scope, roles/permissions and audit foundations.
- Encrypted server-side provider credential storage.
- Generic remote and local OpenAI-compatible provider adapter and central free-only gateway.
- Curated executable endpoint presets for OpenRouter, Groq, DeepSeek, Cerebras, Mistral, Fireworks, OpenAI, NVIDIA NIM, xAI/Grok, Google AI Studio, Cloudflare Workers AI, FreeLLMAPI, LiteLLM, Bifrost, OmniRoute, Ollama, LM Studio, vLLM and SGLang. Most cloud presets use the generic OpenAI-compatible adapter; a preset is not proof of a dedicated native connector, free quota, live compatibility or availability.
- Searchable in-app and public-site inventory of the user's requested ecosystem across coding-agent clients, hosted aggregators, self-hosted gateways, direct/inference providers, cloud AI platforms, local model servers, multimodal services and API-management infrastructure. Catalog-only entries are explicitly unverified and are not presented as implemented connectors.
- FreeLLMAPI ready-model discovery filtering, sanitized routing attribution and persisted provider-usage metadata.
- Model registry/health/evaluation metadata and constrained model-selection scoring.
- Agent registry/versioning/evaluation and model-only workflow execution with database-backed leases/fencing.
- Linux paired Runtime foundations, workspace operations and explicitly approved Bubblewrap process execution.
- Native Node.js process manager for API/web services, with per-user configuration and process supervision. PostgreSQL remains an independently managed host service. Legacy one-shot installers that cloned a moving `main` branch have been removed; the npm CLI is the intended stable end-user entry point after publication.
- npm bootstrap/management CLI source under `packages/cli`; it downloads a versioned GitHub Release archive and checks SHA-256 and archive paths before installation.
- Electron desktop shell and Windows NSIS, macOS DMG/ZIP and Linux AppImage/DEB/RPM build targets. PR #45's three desktop package jobs passed; outputs are unsigned CI artifacts, not certified installers.

## Confirmed limitations and release blockers

### Provider ecosystem
- Most provider presets are endpoint/configuration entries using the generic OpenAI-compatible adapter, not vendor-specific production integrations.
- Streaming and provider-specific protocol dialects are incomplete. Anthropic Messages and OpenAI Responses compatibility for Claude Code/Codex clients is not complete. Image/audio/video provider operations are not established as production-ready.
- OpenCode, OmniRoute and FreeLLMAPI are not interchangeable: the current source has an OmniRoute preset, FreeLLMAPI discovery handling and generic gateway configuration, not a complete managed integration for every connector's auth, discovery, usage, quota, health and failure semantics.
- A successful model discovery or health check does not prove a real authenticated inference request.

### Quotas, usage and the 100-trillion objective
- `ProviderQuotaService` currently exposes a reservation/release interface; a persistent atomic quota ledger is not wired through the production unified gateway.
- The gateway blocks provider-wide limited-free offers when quota enforcement is unavailable. There is no demonstrated per-user, per-provider-key, per-model, per-agent, per-project and per-tenant quota reservation/settlement lifecycle.
- `ProviderUsage` currently records tenant/project/provider/model/request/task and usage metadata, but does not persist the credential ID, requesting user ID or agent ID, and the request ID is not a unique idempotency key. Provider usage metadata and FreeLLMAPI snapshots are not a fully reconciled accounting ledger.
- No evidence supports a promise of 100 trillion free tokens per month. This is a capacity objective, not an available entitlement. Actual free capacity depends on provider-issued quotas, regions, terms, rate limits and availability; local inference must be measured separately.

### Chat, conversations and project lifecycle
- The web navigation has no Chat/Conversations workspace, and the Prisma schema has no persistent Conversation/Message/Turn model. Project detail currently exposes a one-shot AI request and displays its result; it does not provide durable multi-turn chat history, message revisions, conversation search/export, or conversation-level memory.
- Project create/list/detail, tasks, context and requirements foundations exist. A complete project intake-to-build lifecycle, automatic language/framework detection, autonomous repository scaffolding, and governed close/archive/reopen lifecycle are not demonstrated end-to-end.

### Agents and Runtime
- Agent selection and model-only workflow steps exist, but a complete autonomous multi-agent workforce is not implemented.
- Tool-declaring agents are rejected until scoped tool grants and an isolated Runtime tool bridge exist. Durable outbox scheduling, fair scheduling, dead-letter recovery, mid-step checkpoints and robust cancellation/retry semantics remain incomplete.
- The restricted process/workspace Runtime is Linux-only and requires Linux sandbox facilities. Desktop packaging on Windows/macOS does not provide native Windows/macOS Runtime parity.
- The human freelance marketplace, contracts, milestones, timesheets, payments, escrow and disputes are not a complete implemented domain.

### Desktop, CLI and distribution
- Electron shell and build targets exist; clean-machine install/upgrade/uninstall, signed Windows builds, macOS signing/notarization, OS credential-store integration, auto-update and rollback are not verified.
- Desktop bootstrap requires Node.js 22+ and npm to install the npm CLI; the desktop app does not bundle PostgreSQL or the execution Runtime.
- The npm package has not been published. Package-name availability/ownership, first stable publication, Trusted Publisher configuration and clean-host installation are unverified. The chosen first-stable route requires a one-time owner-authenticated `0.1.0` publication before npm Trusted Publishing can be configured; that first version will not carry an OIDC provenance attestation. Subsequent versions can use OIDC provenance.
- Release-archive upgrades are intentionally blocked until transactional migration, backup, rollback and recovery are implemented and accepted.
- SHA-256 detects archive corruption; it is not a publisher signature. SBOM and signed source provenance are not yet included in the stable release process.

### Production operations and security
- The repository is a local-evaluation/self-hosting foundation, not a certified public multi-tenant production deployment.
- The encryption schema stores `keyVersion`, but decryption currently uses only the single `SECRETS_MASTER_KEY` environment value and does not select a versioned keyring. Master-key rotation/recovery is not implemented. Distributed rate limiting, external secret management, deployment TLS/reverse proxy, firewall/egress policy, monitoring, HA, scheduled backups, restore drills and disaster recovery require implementation and deployment-specific verification.
- No live provider inference, clean-host browser journey, backup/restore drill or penetration test was performed as part of this remote GitHub review.

## Installation scope currently supported by source

- Linux: Node.js 22+, npm, Git, OpenSSL and PostgreSQL 16+.
- macOS: Node.js 22+, npm, Git, OpenSSL and PostgreSQL 16+.
- Windows 10/11: Node.js 22+, npm, Git and PostgreSQL 16+.
- Desktop build targets: Windows x64 NSIS, macOS universal DMG/ZIP, Linux x64 AppImage/DEB/RPM; build success does not certify signed or clean-machine installation.

The native source-evaluation path prepares the workspace and starts per-user Node.js services. The npm package is not published, and no stable end-user installer is available yet. It does not establish native execution Runtime support on every OS or public production hosting.

## Repository hygiene and validation policy

The PR #45 merge baseline contained 300 tracked blobs and 81 Markdown files under `docs/`. The hardening branch now contains 285 tracked blobs and 69 Markdown files after reference-checked removal of 12 superseded documentation files, two obsolete internal report artifacts, two moving-branch installers and one hardcoded host preflight script. The current tree has no path matching test/tests, __tests__, fixture directories, *.test.*, *.spec.*, or Vitest/Jest configuration. This confirms the requested no-test-files policy for the current branch; it does not mean the product has been behaviorally verified. CI contains build, type/static/syntax, secret scan, dependency audit, Prisma and packaging checks, not regression or end-to-end test coverage.

## npm first-stable-release policy

The selected path is **first stable release**, not a public bootstrap/prerelease package. Do not publish `0.0.0-bootstrap`, `next`, a placeholder or an unverified package. The intended first package version is `0.1.0`, owned by the approved npm account `mr_joe_online` after the owner verifies `npm whoami`, package-name availability and all release gates. See [npm CLI distribution](NPM-CLI.md) for the coordinated first-publish and OIDC sequence.

## Required closure gates

1. Finish the full source/reference audit and reconcile duplicate/obsolete documentation without deleting referenced specifications.
2. Complete the persistent atomic quota ledger and integrate reservation, settlement, idempotency, cancellation and reconciliation into every provider request.
3. Implement and verify dedicated connector adapters and truthful per-model free/trial/paid/unknown/self-hosted eligibility.
4. Complete required streaming and coding-client protocol adapters.
5. Complete durable agent orchestration, scoped tool grants and isolated Runtime tool bridge.
6. Provision and supervise Runtime workers; define and validate non-Linux execution isolation.
7. Complete desktop clean-host lifecycle, secure credential storage, signing/notarization, updates and rollback on each target OS.
8. Complete clean-host CLI install, first-owner setup, authenticated provider inference and backup/restore on disposable hosts.
9. Complete production operations/security controls, key rotation/recovery, distributed rate limiting, monitoring and recovery drills.
10. Complete SBOM, signed source provenance, third-party notice review and npm first-stable publication/OIDC verification.
11. Verify repository rulesets, protected tags, environment approvals and least-privilege workflow permissions.
12. Reassess the no-test-files constraint before stable release. If it remains absolute, require an independently executed and auditable external/manual acceptance record; do not claim automated regression coverage.

**Decision: PRE-RELEASE.** No stable release or production-ready claim is justified until the applicable gates have commit-specific evidence and owner approval.
