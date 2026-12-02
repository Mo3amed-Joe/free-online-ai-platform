# Free AI Mr. Joe Platform — Current Release Status

Last reviewed: 2 December 2026  
Main baseline reviewed: `c536f0c5dcfd0162d32a79bbf9e520c0b5ff7e47`  
Latest main change: documentation alignment for Claude Code and Codex guidance  
Product display name: **Free AI Mr. Joe Platform**  
npm CLI package: `free-ai-mr-joe-platform` (source package version 0.1.0; not published)  
CLI executable: `free-ai`  
License: Apache-2.0; copyright notice: **Copyright 2026 Mr. Joe**  
Release status: **PRE-RELEASE — NO STABLE RELEASE TAG**.

## Release decision

Do not publish a stable release or claim internet-facing production readiness. The repository is an actively developed pre-release platform. A green build does not prove live inference, full workflow behavior, secure production deployment, desktop readiness, or supported-OS Runtime parity.

## Latest verified repository checks

The latest fully completed main-branch validation evidence available during this review is for commit `ca0f3aa24c4b858cec669130d6a71328ad7370a3`:

- CI: passed.
- CodeQL: passed.
- Dependency Audit: passed.

Main subsequently advanced through documentation-only changes to `c536f0c5dcfd0162d32a79bbf9e520c0b5ff7e47`. No workflow run is associated with this final documentation commit in the available run evidence. Do not describe the earlier check results as a run against the later commit. Re-check CI and security workflows against the exact release candidate before publishing.

Current CI validation includes frozen dependency installation, no-test-assets policy, documentation-link checks, Prisma validation/client generation, API/Runtime/Web builds, installer and CLI syntax checks, npm package dry-run, production dependency audit, and Docker Compose configuration. Windows installer PowerShell syntax is checked separately. Gitleaks and CodeQL run in dedicated workflows.

These are build/static/security/configuration checks, not automated regression or end-to-end tests.

## Implemented foundations

- First-owner bootstrap, server-managed browser sessions, tenant/project APIs, and permission-checked project access.
- Provider/model administration and central routing through generic remote and local OpenAI-compatible adapters.
- Presets for OpenRouter, Groq, DeepSeek, Cerebras, Mistral, Fireworks, OpenAI, FreeLLMAPI, LiteLLM, Bifrost, Ollama, and LM Studio.
- FreeLLMAPI ready-model discovery filtering, sanitized upstream route attribution, persisted provider-usage metadata, and a protected read-only usage snapshot endpoint.
- Model selection checks enabled/available state, privacy approval, and free/self-hosted billing policy metadata. Unknown pricing is not treated as free.
- Linux Runtime foundations for pairing, heartbeat, workspace operations, and explicitly approved Bubblewrap process execution.
- Constrained model-only AGENT workflow steps using active evaluated agents and Free-Only/privacy-approved model routing, with database-backed leases and fencing.
- Docker Compose local-evaluation stack for PostgreSQL, API, and web console.
- Bash and PowerShell system-installation scripts, plus a separate npm bootstrap/management CLI source package.

## Known limitations

- Provider presets are mostly protocol-compatible configurations, not native integrations for every provider brand. The current adapter supports compatible chat/structured completions, embeddings, and model discovery; provider-specific dialects, streaming, image/audio/video inference, and several modalities remain unsupported. NVIDIA, Google AI Studio, Cloudflare Workers AI, OpenCode, and OmniRoute do not have dedicated production connectors in the current codebase.
- A configured provider or discovered model is not proof that live inference works or that the model is free. Provider terms, model billing, quotas, and availability can change independently.
- Provider quota enforcement is not implemented end-to-end. `ProviderQuotaService` currently defines a reservation interface but has no persistent quota repository and is not wired into the production provider runtime/gateway. `FREE_LIMITED` provider connections are blocked with `PROVIDER_QUOTA_ENFORCEMENT_UNAVAILABLE`. `ProviderUsage` records tenant/project/provider/model/task usage but has no user or agent attribution, and there is no atomic per-key, per-model, per-user, per-agent, or per-tenant quota ledger. FreeLLMAPI usage snapshots are read-only and are not reconciled into local limits or a usage dashboard.
- Agents that declare tools are rejected until scoped tool grants and the isolated Runtime tool bridge exist. Durable outbox scheduling, fairness, dead-letter recovery, and mid-step checkpoints remain open.
- Compose does not provision or start a Runtime worker. Runtime execution currently requires Linux, Bubblewrap, and prlimit. Native Windows/macOS Runtime parity is not certified.
- No native desktop application project or signed desktop installers are present in the current repository tree.
- The freelance marketplace, human workforce contracts, payment-provider integration, disputes, escrow, and payouts are not implemented as a complete product domain.
- The npm package is not published. Package-name availability, registry ownership, clean-host installation, upgrade, rollback, and restore have not been verified. Its installer refuses to download a moving `main` branch and requires a published stable GitHub Release archive and checksum.
- Claude Code and Codex are not certified end-to-end integrations. The current compatibility document is a design guide; the Anthropic Messages and OpenAI Responses gateway protocols are not implemented as complete compatible endpoints.
- No verified evidence currently demonstrates aggregate free-provider capacity at the scale of 100 trillion tokens per month. Such capacity depends on real provider quotas, rate limits, model eligibility, and operator/user-owned resources; the platform cannot create or guarantee third-party free capacity.

## Installation support

The current system installation paths target:

- Linux with Bash, Docker Engine, and Compose v2.
- macOS with Bash and Docker Desktop/Compose v2.
- Windows 10/11 with PowerShell 7, Docker Desktop, and WSL 2/Linux containers.

These paths provide a local-evaluation application stack. They do not certify a native desktop application, native Windows/macOS Runtime, or internet-facing production deployment.

## Validation policy

At the product owner's explicit direction, tracked automated test files, test fixtures, test runners, and test-plan artifacts were removed from the current main-branch tree. CI enforces the no-test-assets policy. CI still performs static/build/security/configuration validation, but it does not provide automated regression, integration, E2E, installer-behavior, or sandbox-acceptance coverage.

Some product specifications may retain acceptance criteria as design requirements. Those documents are not executable tests and must not be described as test coverage. Historical test results from commits before removal remain historical evidence only; deleting files from the current tree does not erase Git history.

## Required release gates

1. Demonstrate a real authenticated inference request through at least one approved external HTTPS provider using an operator-supplied key.
2. Complete a real browser journey on a clean installation: owner bootstrap, password change, login/logout, user administration, provider setup, model enablement, project request, and session revocation.
3. Validate install, upgrade, rollback, backup, and restore on clean supported hosts.
4. Certify actual Windows and macOS host behavior and distinguish application-container support from native Runtime support.
5. Complete production deployment controls: TLS/reverse proxy, firewall and egress policy, external secret management, monitoring, process supervision, scheduled backups, restore drills, and recovery procedures.
6. Implement the Runtime lifecycle, scoped tool grants, isolated tool bridge, durable worker/outbox, fair scheduling, dead-letter recovery, and safe cancellation semantics.
7. Implement and review the freelance domain and payment/legal controls before enabling contracts, escrow, or payouts.
8. Verify npm name availability and ownership, configure npm Trusted Publishing, complete clean-host installation and package-content review, and publish only after a matching stable GitHub Release archive/checksum and applicable release gates are approved.
9. Produce an SBOM and signed provenance for a versioned release.
10. Configure main branch protection/rulesets and release permissions.
11. Build and certify native desktop packages, update lifecycle, signing/notarization, and platform-specific Runtime strategy before advertising desktop availability.

**Current release decision: PRE-RELEASE.** No stable or production-ready claim is justified until applicable gates have commit-specific evidence and a residual-risk review.
