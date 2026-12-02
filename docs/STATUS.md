# Free AI Mr. Joe Platform — Current Release Status

Last reviewed: 2 December 2026  
Main baseline reviewed: `c365643c139a1d16b77a2f4482a10c519b9e4975`  
Product display name: **Free AI Mr. Joe Platform**  
npm CLI package: `free-ai-mr-joe-platform` (merged in main at version 0.1.0; not published to npm; package-name availability and clean-host installation are not yet verified)  
Release status: **PRE-RELEASE — NO STABLE RELEASE TAG**.

## Release decision

Do not publish a stable or internet-facing production release yet. A green build is not evidence of complete product acceptance, live provider connectivity, security correctness, or supported-OS parity.

## Latest repository validation evidence

On main commit `c365643c139a1d16b77a2f4482a10c519b9e4975`:

- **CI passed**: frozen pnpm installation, no-test-assets guard, local documentation links, Prisma validation/client generation, API/Runtime/Web builds, installer syntax, npm CLI syntax and `npm pack --dry-run`, production dependency audit, and Docker Compose configuration.
- **Windows installer syntax passed** on the same commit.
- **Gitleaks source/secret scan passed** on the same commit.
- **Dependency Audit passed** on the same commit.
- CodeQL was still running at the time this status was prepared; do not infer a CodeQL result from the other checks.

These are build/static/security/configuration checks, not automated regression or end-to-end tests. The project has no tracked test suite by explicit product decision.

## Implemented foundations

- Owner bootstrap, server-managed browser sessions, tenant/project APIs, and permission-checked project access.
- Provider/model administration and central routing through generic remote and local OpenAI-compatible adapters.
- Presets for OpenRouter, Groq, DeepSeek, Cerebras, Mistral, Fireworks, OpenAI, FreeLLMAPI, LiteLLM, Bifrost, Ollama and LM Studio.
- FreeLLMAPI ready-model discovery filtering, sanitized route attribution, persisted ProviderUsage metadata, and a protected read-only usage snapshot endpoint.
- Model selection checks enabled/available state, privacy approval, and free/self-hosted billing policy metadata. Unknown pricing is not treated as free.
- Linux Runtime foundations for pairing, heartbeat, workspace operations, and explicitly approved Bubblewrap process execution.
- Constrained model-only AGENT workflow steps using active evaluated agents and Free-Only/privacy-approved model routing, with database-backed leases and fencing.
- Docker Compose local-evaluation stack for PostgreSQL, API, and web console; Linux/macOS Bash and Windows PowerShell installation scripts.

## Known limitations

- Provider presets are mostly protocol-compatible configurations, not native integrations for every provider brand. The adapter currently supports compatible chat completions, embeddings, and model discovery; provider-specific dialects and several modalities remain unsupported.
- A configured provider or a discovered model is not proof that live inference works or that a model is free.
- Provider usage snapshots are not yet reconciled into a local quota ledger or displayed in a complete usage dashboard.
- Agents that declare tools are rejected until scoped tool grants and the isolated Runtime tool bridge exist. Durable outbox scheduling, fairness, dead-letter recovery, and mid-step checkpoints remain open.
- Compose does not provision or start a Runtime worker. Runtime execution currently requires Linux, Bubblewrap, and prlimit; native Windows/macOS Runtime parity is not certified.
- The freelance marketplace, human workforce contracts, payment-provider integration, disputes, escrow, and payouts are not implemented as a complete product domain.
- The existing system installer is an application installer, not an npm package installation. A dedicated npm CLI bootstrap package is included in main. It is not yet published to npm or install-verified. Its release workflow is gated on a matching versioned GitHub Release, npm Trusted Publishing configuration, and clean-host acceptance. Clean-machine installation, upgrade, rollback, and restore are not yet verified.
- Claude Code and Codex are not yet certified as end-to-end integrations. Any future integration must use supported authentication and documented extension/provider interfaces; it must not bypass subscriptions, paid access, or provider terms.

## Installation support

The current installation scripts target:
- Linux with Bash, Docker Engine, and Compose v2.
- macOS with Bash and Docker Desktop/Compose v2.
- Windows 10/11 with PowerShell 7, Docker Desktop, and WSL 2/Linux containers.

These paths provide a local evaluation stack. They do not certify native Runtime support across all three operating systems or an internet-facing production deployment.

## Validation policy change

At the product owner's explicit direction, all tracked automated test files, test fixtures, test runners, and test-plan/acceptance-test documents have been removed from the current main-branch repository tree. The CI workflow now provides build, type/static, dependency, source-security, package dry-run, documentation-link, and configuration validation only. It does not provide automated regression, integration, E2E, installer-behavior, or sandbox-acceptance coverage.

Historical CI/test results from commits before the removal remain historical evidence only. The deletion does not erase prior Git history. This deliberate reduction in verification materially increases regression risk and must be reflected in all release claims.

## Required release gates

1. Prove a real authenticated inference request through at least one approved external HTTPS provider using an operator-supplied key.
2. Complete a real browser journey on a clean installation: owner bootstrap, password change, login/logout, user administration, provider setup, model enablement, project request, and session revocation.
3. Validate install, upgrade, rollback, backup, and restore on clean supported hosts.
4. Certify actual Windows and macOS host behavior; distinguish application-container support from native Runtime support.
5. Complete production deployment controls: TLS/reverse proxy, firewall and egress policy, external secret management, monitoring, process supervision, scheduled backups, restore drills, and recovery procedures.
6. Implement the Runtime lifecycle, scoped tool grants, isolated tool bridge, durable worker/outbox, fair scheduling, dead-letter recovery, and safe cancellation semantics.
7. Implement and review the freelance domain and payment/legal controls before enabling contracts, escrow, or payouts.
8. The npm CLI source package is merged. Before publishing, verify npm name availability and owner access, configure npm Trusted Publishing, complete clean-host installation and package-content review, and ensure a matching stable GitHub Release archive/checksum exists. Publish only after the platform's applicable release gates and provenance review are approved.
9. Produce an SBOM and signed provenance for a versioned release.
10. Configure main branch protection/rulesets and release permissions.

**Current release decision: PRE-RELEASE.** No stable or production-ready claim is justified until the applicable gates have commit-specific evidence and a residual-risk review.
