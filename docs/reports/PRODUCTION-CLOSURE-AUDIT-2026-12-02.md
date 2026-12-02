# Production Closure Audit — 2 December 2026

Repository: `online-life/free-online-ai-platform`  
Reviewed baseline: `366d7290a69511bf755fdd5193b39180b0281ed2`  
Review method: remote GitHub tree and reference inventory, plus targeted inspection of critical provider, quota, secret-vault, authentication, authorization, Runtime, CLI, desktop, migration, workflow and documentation paths. This is not yet a line-by-line manual review of every one of the 284 tracked files; a complete module-by-module file review remains open. No local deployment, live provider API call, penetration test, or clean-host install was performed.

## Executive decision

**PRE-RELEASE — NOT CERTIFIED FOR INTERNET-FACING PRODUCTION.**

The repository contains a substantive self-hosted AI platform foundation. It is not yet the full free-model marketplace, independently quota-governed agent workforce, provider connector ecosystem, cross-platform execution runtime, or production distribution system described in the product vision.

No evidence supports a promise of 100 trillion free tokens per month. Treat that as a future capacity objective. Provider free tiers and quotas are controlled by each upstream provider and can change, expire, vary by region, or be withdrawn.

## Repository and PR state

- Default branch: `main`.
- PR #45 was squash-merged at `366d7290a69511bf755fdd5193b39180b0281ed2`.
- PR #45 added the Electron desktop shell, Windows/macOS/Linux packaging targets, per-user Compose project and PostgreSQL volume isolation, dynamic loopback ports, CLI `api-url`, and associated installation documentation.
- PR-head CI, CodeQL, dependency audit and all three desktop packaging jobs passed. These checks do not prove end-to-end installation or application acceptance.
- Repository is public. No stable release or npm package is published.
- Root workspace is private; publishable CLI package is `free-online-ai-platform`, version `0.1.0`, executable `free-ai`.
- License: Apache-2.0. Copyright: `Copyright 2026 Mr. Joe`.

## Repository hygiene

At the PR #45 merge baseline, the Git tree contained 300 tracked blobs and 81 Markdown files under `docs/`. A reference scan then found 12 superseded legacy documentation files with no inbound references outside the obsolete inventory: one old governance document, old architecture/security/data/API/event documents, and five superseded ADRs. Those 12 files were removed on the hardening branch. Two obsolete internal report artifacts (the stale publication inventory and an unsubmitted Claude application brief) were also removed. The resulting hardening-branch tree contains **284 tracked blobs** and **69 Markdown files under docs/**. Two legacy one-shot installers that cloned a moving `main` branch and one hardcoded `/opt/free-ai` preflight script were also removed. The source-release builder now requires the Compose setup scripts and the actual `free-ai` lifecycle scripts instead of the deleted installers.

No path in the resulting tree matches a test/tests directory, __tests__, fixture directory, *.test.*, *.spec.*, Vitest configuration or Jest configuration. This confirms the requested no-test-file policy in the reviewed tree; it does not establish behavioral correctness. The canonical architecture, data, contract, security and ADR documents remain under docs/17 through docs/21, and the documentation index/developer guide were updated to point to the current contracts. A dedicated OmniRoute connector guide was added; OpenCode is documented as a coding-agent client rather than an inference provider.

## Architecture and data

Confirmed foundations:
- Node.js/TypeScript API and browser application.
- PostgreSQL persistence through Prisma, with ordered migrations.
- Tenant/project scoped entities, sessions, roles, permissions and audit foundations.
- Server-side encrypted provider credentials.
- Provider/model registry, health and evaluation metadata.
- Agent registry/versioning/evaluation and constrained workflow execution.
- Paired Linux Runtime foundations with workspace operations and explicitly approved Bubblewrap process execution.
- Docker Compose local-evaluation installation and Bash/PowerShell installers.
- Dedicated npm CLI source and Electron desktop shell.

Critical gaps:
- Compose does not provision a durable Runtime worker.
- Runtime process isolation is Linux-only; native Windows/macOS Runtime parity is absent.
- The secret schema records a `keyVersion`, but decryption currently uses only one `SECRETS_MASTER_KEY` and does not resolve historical key versions. No full key rotation/recovery lifecycle is implemented.
- Public production deployment controls (TLS/reverse proxy, distributed rate limiting, external secrets, firewall/egress, monitoring, HA, scheduled backups, restore drills and disaster recovery) are not certified.

## Provider ecosystem and connectors

Current provider presets include OpenRouter, Groq, DeepSeek, Cerebras, Mistral, Fireworks, OpenAI, NVIDIA NIM, xAI/Grok, Google AI Studio, Cloudflare Workers AI, FreeLLMAPI, LiteLLM, Bifrost, OmniRoute, Ollama, LM Studio, vLLM and SGLang.

Most cloud providers use the generic OpenAI-compatible adapter. A preset is endpoint configuration, not a native provider connector. It does not prove auth compatibility, streaming, model discovery, usage/quota reporting, modality support, live inference or a free entitlement.

Provider work still required:
- Dedicated provider-specific auth/protocol adapters where OpenAI compatibility is insufficient.
- Explicit model catalog and billing classification: verified permanent free, verified limited free, promotional/trial, paid, self-hosted, unknown.
- Evidence timestamps, region and eligibility metadata; unknown or expired offers must fail closed.
- Streaming and provider-specific dialects.
- Anthropic Messages and OpenAI Responses compatibility before claiming Claude Code/Codex gateway support.
- Explicit connector adapters for OpenCode/OmniRoute/FreeLLMAPI with upstream model identity, attribution, quota, health and error propagation.

## Quota and usage accounting

- `ProviderQuotaService` defines a reservation/release interface, but no persistent atomic quota repository is wired into the production gateway.
- The gateway blocks provider-wide limited-free offers when enforcement is unavailable.
- `ProviderUsage` stores tenant/project/provider/model/request/task and usage metadata, but does not store the credential ID, requesting user ID or agent ID, and its request ID is not unique/idempotent. Usage records are therefore not a complete per-user, per-key, per-model, per-agent, per-project and per-tenant quota ledger.
- Aggregator snapshots are not reconciled into a single idempotent accounting ledger.
- There is no verified exhaustion-aware routing with independent reservations and settlement.

Required: atomic reservations, concurrency safety, idempotency, preflight balance checks, post-response settlement, refunds/releases on failure, partial usage, retries, cancellations, resets and provider reconciliation.

## Chat, conversations and project lifecycle

- The browser navigation contains no Chat/Conversations page.
- The Prisma schema contains project context/comments but no durable Conversation, Message, Turn, Attachment or MessageRevision entities.
- Project detail offers a single project-scoped AI request; the current UI displays the result and usage but does not save multi-turn chat history, message edits, conversation summaries, export/search, or conversation-scoped memory.
- Project create/list/detail, task, requirements and context foundations exist. A full intake-to-plan-to-code-to-review-to-delivery lifecycle, automatic stack/language detection, autonomous scaffolding, and governed close/archive/reopen transitions are not implemented as a complete user journey.

## Agent workforce and project lifecycle

- Agent registry and evaluation metadata exist.
- Workflow agent steps are constrained to evaluated active agents and approved model routes.
- Tool-declaring agents are rejected until scoped tool grants and an isolated Runtime tool bridge exist.
- Durable outbox/worker scheduling, fair scheduling, dead-letter recovery, checkpoints, robust cancellation/retry and multi-agent delegation are incomplete.
- Project understanding, language/framework detection and autonomous create/build/repair/close workflows are not demonstrated end-to-end.
- Human freelance contracts, worker onboarding, milestones, timesheets, payments, escrow, disputes and payouts are not a complete implemented domain.

## Desktop, CLI and distribution

- Electron desktop shell exists. PR #45's Windows NSIS, macOS DMG/ZIP and Linux AppImage/DEB/RPM packaging jobs passed.
- Artifacts are unsigned. Clean-machine install/upgrade/uninstall, code signing, macOS notarization, OS credential storage, auto-update and rollback remain incomplete.
- Desktop bootstrap requires Node.js 22+ and npm; it installs the CLI from npm. It does not bundle Docker, PostgreSQL or the execution Runtime.
- npm package source exists but the package is not published. The intended owner is `mr_joe_online`; registry ownership must be verified by the owner.
- User-selected release policy is first stable version `0.1.0`, not a placeholder or prerelease. First npm publication and Trusted Publisher configuration require coordinated owner action. npm requires the package to exist before Trusted Publishing can be configured; therefore the first stable version is owner-authenticated and does not receive OIDC provenance. Subsequent versions can use OIDC provenance.
- Release-archive upgrades are blocked until transactional migrations, backup and rollback are implemented.
- Source SHA-256 is not a publisher signature; SBOM and signed source provenance are outstanding.

## Security and legal

- Apache-2.0 license and NOTICE exist, with Copyright 2026 Mr. Joe.
- Provider secrets are intended to remain server-side and encrypted.
- Do not use account creation, credential rotation, key pooling or connector chaining to evade provider quotas, rate limits, regional restrictions, identity checks or terms.
- The project must distinguish its software license from third-party provider terms, third-party package licenses and trademark rights.
- No claim of zero vulnerabilities or completed penetration testing is made.

## Required next phases

1. Complete the file/reference inventory and remove only files proven unused or superseded; consolidate duplicate documentation and correct all links.
2. Complete provider-specific connectors and capability/protocol support.
3. Implement and integrate the persistent quota ledger and truthful model eligibility lifecycle.
4. Implement durable multi-agent orchestration, scoped tool grants and isolated execution.
5. Provision Runtime worker services and define non-Linux execution isolation.
6. Harden secrets, key rotation/recovery, distributed rate limits and production deployment controls.
7. Complete desktop clean-host lifecycle, signing/notarization, credential storage and updater/rollback.
8. Complete npm first stable publication and OIDC release workflow verification.
9. Execute clean-host install, provider inference, backup/restore and manual acceptance on Linux, Windows and macOS. Because automated test files are explicitly prohibited, retain external/manual evidence and do not claim automated regression coverage.
10. Produce SBOM, signed provenance, final license/NOTICE review and release approval.

## Confidence and limits

This audit is a remote source/configuration review tied to the exact commit above. It is not code execution, live service verification, penetration testing, legal advice, or proof that the application is free of vulnerabilities. Re-run applicable checks and operational acceptance against the exact stable release candidate.
