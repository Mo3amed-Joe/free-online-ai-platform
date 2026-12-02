# Free Online AI Platform — Release Status

Last reviewed: 2 December 2026  
Source baseline: `main` at `57bc184a10bc0de75f4415ada963d1972031649e`; desktop and per-user runtime work is tracked in PR #44.  
Product name: **Free Online AI Platform**  
Planned npm package: `free-online-ai-platform` — not published; registry ownership is unverified.  
CLI executable: `free-ai`  
Copyright: **Copyright 2026 Mr. Joe**  
License: Apache-2.0  
Release state: **PRE-RELEASE — NO STABLE TAG OR PUBLISHED PACKAGE**.

## Release decision

Do not claim production readiness, publish a stable release, or advertise the npm installation command as available. The current source is a development/local-evaluation platform. A successful build is not proof of live inference, end-to-end agent operation, clean-host installation, backup recovery, native desktop behavior, or production security.

The repository rename from `online-life/free-ai-platform` to `online-life/free-online-ai-platform` is an owner-level GitHub repository setting change. Source URLs and release configuration are prepared for the target identity, but the GitHub repository itself has not been renamed by this code change.

The npm package name is not reserved by the repository. The owner must verify and claim it in the npm registry. A web search result or an npm 404 is not proof that the name is publishable or that the owner controls it.

## Verified foundations

- First-owner bootstrap, server-managed browser sessions, tenant/project APIs, and permission-checked project access.
- Provider/model administration and generic OpenAI-compatible remote/local adapters.
- Presets for OpenRouter, Groq, DeepSeek, Cerebras, Mistral, Fireworks, OpenAI, FreeLLMAPI, LiteLLM, Bifrost, Ollama and LM Studio.
- Model selection checks enabled/available state, privacy approval, and free/self-hosted billing policy metadata. Unknown pricing is not treated as free.
- FreeLLMAPI ready-model discovery filtering, sanitized route attribution, persisted usage metadata, and a protected read-only usage snapshot endpoint.
- Constrained model-only AGENT workflow steps using active evaluated agents and Free-Only/privacy-approved routing, with database-backed leases and fencing.
- Linux Runtime foundations for pairing, heartbeat, workspace operations, and explicitly approved Bubblewrap process execution.
- PostgreSQL/Prisma persistence, Docker Compose local-evaluation stack, Bash/PowerShell installation scripts.
- npm bootstrap CLI source under `packages/cli`; the package is not published.

## Important limitations

- Provider presets are mostly protocol-compatible configurations, not native integrations for every provider. Provider-specific dialects, streaming, and several modalities remain unsupported.
- A configured provider or discovered model does not prove live inference, a free tier, or remaining quota.
- Provider usage snapshots are not reconciled into a complete local quota ledger for each user, provider account, API key, model, and agent.
- Tool-declaring agents are rejected until scoped tool grants and the isolated Runtime tool bridge exist. Durable outbox scheduling, fair scheduling, dead-letter recovery and mid-step checkpoints remain incomplete.
- Compose does not provision or start a Runtime worker. The current workspace/process sandbox is Linux-only and requires Linux sandbox prerequisites. Native Windows/macOS Runtime parity is not implemented or certified.
- A first Electron desktop shell now exists under `apps/desktop`, with Windows NSIS, macOS DMG/ZIP and Linux AppImage/DEB/RPM build targets plus a manual/matrix packaging workflow. These are unsigned build targets, not yet verified release installers; clean-machine smoke checks, signing, notarization, auto-update and rollback remain incomplete.
- The desktop shell currently bootstraps the npm CLI (Node.js 22+ and npm required) and delegates local services to Docker Compose. It does not bundle Docker or a database engine.
- The freelance marketplace, human workforce contracts, payments, disputes, escrow and payouts are not implemented as a complete product domain.
- The npm package has not been published. npm name ownership, Trusted Publisher configuration, first OIDC publish, clean-host install, upgrade and rollback are unverified.
- The source archive checksum detects corruption but is not a publisher signature. The release workflow emits a manifest and SHA-256 file; signed source provenance and an SBOM still need to be added and verified before a stable production release.
- No evidence establishes 100 trillion monthly free tokens. Third-party providers control their free quotas, rates, eligibility and availability. Local inference must be accounted separately from provider-issued free usage.

## Supported local-evaluation installation paths

- Linux: Bash, Docker Engine and Compose v2.
- macOS: Bash, Docker Desktop and Compose v2.
- Windows 10/11: PowerShell 7, Docker Desktop and WSL 2/Linux containers.

These installers start a containerized local-evaluation stack. They do not certify a native desktop app or native Runtime on all operating systems.

## Validation policy

At the product owner's explicit direction, tracked automated test files, fixtures, test runners and test-plan artifacts are excluded from the repository. CI performs builds, type/static/syntax checks, dependency audit, source-secret scanning, documentation-link checks, package dry-run, Prisma validation and Compose configuration checks. These are not automated regression, integration, browser, provider-inference, migration, backup/restore or sandbox acceptance tests.

Historical test results from commits before removal are historical evidence only. This release status must not imply that those tests exist or run in the current source.

## Required release gates

1. Complete the GitHub repository rename to `online-life/free-online-ai-platform`, then verify the canonical URL, default branch, clone URL, webhooks and workflow links.
2. Verify that `free-online-ai-platform` is available and can be owned by the intended npm account; create/claim it and enable account-level 2FA.
3. Configure npm Trusted Publishing for the exact repository, workflow filename `npm-publish.yml`, and GitHub environment `npm-publish`. Verify the first OIDC publish within npm's two-day trust-configuration window. Do not store a long-lived npm write token in GitHub.
4. Configure main branch rules, protected release tags, and the `npm-publish` environment approval policy.
5. Update root and CLI package versions together; build the release archive, checksum and manifest from the exact tagged commit.
6. Verify the source archive contains the expected product version, package identity, LICENSE, NOTICE and install scripts; verify checksum and manifest identity before publishing the GitHub Release.
7. Complete clean-host install, owner bootstrap, provider-key configuration, one real authenticated provider inference, CLI lifecycle, and data-preserving backup/restore on disposable infrastructure.
8. Complete production deployment controls: TLS/reverse proxy, firewall/egress policy, external secret management, monitoring, service supervision, scheduled backups, restore drills and recovery procedures.
9. Implement the durable Runtime worker/outbox, scoped tool grants, isolated tool bridge, fair scheduling, cancellation/recovery semantics and non-Linux Runtime strategy.
10. Complete desktop smoke checks on Windows, macOS and Linux; add secure OS credential storage, code signing/notarization, update/rollback and native installer verification before stable desktop distribution.
11. Produce an SBOM and signed provenance for the exact versioned source and release artifacts.
12. Review residual risk, licensing/NOTICE, privacy disclosure and release notes before publishing the stable GitHub Release. Publishing that release triggers the npm OIDC workflow.

**Current release decision: PRE-RELEASE.** No stable release or production-ready claim is justified until the applicable gates have commit-specific evidence and an approved residual-risk review.
