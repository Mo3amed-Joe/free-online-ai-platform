# Free AI Platform — Current Release Status

Last reviewed: 2026-12-02  
Main commit: be91dc7fb29c9029e9b9ef6a8b13a8f597a16ba0  
Current release status: **PRE-RELEASE — NO STABLE RELEASE TAG**.

This document separates repository-level verification from real-world product
acceptance and deployment readiness. Passing CI does not certify live
third-party inference, native Runtime support on every desktop OS, or an
internet-facing production deployment.

## Main branch and verification evidence

The production-hardening work was merged in commit
0245cce94b990c33ba3f262c096775645b8338ec. Cross-platform installer and
provider-connection improvements were merged in commit
be91dc7fb29c9029e9b9ef6a8b13a8f597a16ba0 (PR #9).

The latest main-branch verification for be91dc7fb29c9029e9b9ef6a8b13a8f597a16ba0 completed successfully:

- [CI #98](https://github.com/online-life/free-ai-platform/actions/runs/46894587897):
  build, unit/contract/API/auth/Runtime/operations tests, PostgreSQL
  backup/restore, Linux sandbox acceptance, dependency audit, Compose
  validation, and installer-backed clean Docker Compose startup.
- [CodeQL #80](https://github.com/online-life/free-ai-platform/actions/runs/46894587804):
  passed.
- [Dependency Audit #80](https://github.com/online-life/free-ai-platform/actions/runs/46894587935):
  passed.
- Windows PowerShell installer validation: passed on the PR head before merge.
- Gitleaks secret/source scan: passed on both the PR head and main CI.

The merged installer changes include a Windows PowerShell 7 setup path,
Windows/macOS/Linux first-run documentation, health-wait behavior for the
Bash installer, cloud and local Ollama/LM Studio presets, and additional
OpenAI-compatible adapter destination/redirect/response-size protections.

## Implemented capabilities and limits

- Owner bootstrap, server-managed browser sessions, tenant/project APIs, and
  permission-checked project access have focused integration coverage.
- Provider/model administration and routing support generic
  OPENAI_COMPATIBLE remote HTTPS and LOCAL_OPENAI_COMPATIBLE local
  endpoints. The UI includes presets for several compatible cloud services,
  Ollama, and LM Studio.
- The remote adapter supports compatible chat completions, embeddings, and
  model discovery. It is not a native adapter for every provider brand.
- Unknown pricing is not treated as free. Model availability, pricing
  classification, privacy approval, and enablement remain distinct controls.
- The Linux Runtime supports pairing, heartbeat, workspace operations, and
  approved Bubblewrap process execution when host prerequisites and local
  bindings are configured.
- Agent and workflow definitions exist, but complete autonomous agent
  orchestration is not integrated end-to-end through the project request path.

## Installation support

The repository includes a Docker Compose evaluation stack for PostgreSQL,
API, and web console. Published ports bind to loopback only.

- **Windows 10/11:** PowerShell 7 and Docker Desktop using WSL 2 with Linux
  containers. Run pwsh -NoProfile -File .\scripts\docker-setup.ps1.
- **macOS:** Docker Desktop, Compose v2, and OpenSSL. Run
  bash scripts/docker-setup.sh.
- **Linux:** Docker Engine, Compose v2, and OpenSSL. Run
  bash scripts/docker-setup.sh.

The installers generate random database credentials, a one-time bootstrap
token, and a 32-byte provider-secret encryption key. The Windows installer
restricts inherited/common broad ACL entries on .env; the Bash installer
uses file mode 0600. Both preserve an existing .env rather than replacing
it, and wait for API/web health checks.

These are desktop local-evaluation paths, not certified public production
installers. The separate Runtime worker remains Linux-only and requires
Bubblewrap and prlimit. Docker Compose does not provision or start a Runtime
worker. Native Windows/macOS Runtime parity is not implemented or certified.

## Verified by automated tests

The latest main CI run passed:

- Prisma validation and client generation.
- API, web, and Runtime builds.
- Unit, contract, API, authentication, Runtime, and operations test suites.
- PostgreSQL backup/restore acceptance.
- Linux Bubblewrap sandbox and unprivileged Runtime workspace/job/revocation
  acceptance.
- Production dependency audit.
- Docker Compose configuration validation and clean installer-backed startup.
- API and web health checks after startup.
- Windows PowerShell parser, secret-generation, .env ACL, and non-overwrite
  tests on the merged PR head.
- Gitleaks and CodeQL security checks.

These are automated CI results. They do not substitute for operator-host
acceptance or a live external provider test.

## Open production release gates

1. **Live provider inference:** run a successful authenticated request against
   at least one approved external HTTPS provider/model. This requires an
   operator-owned API credential, tenant, project, and enabled model. No
   provider secret is embedded in this repository.
2. **Full browser acceptance:** verify the complete clean-install journey in
   an actual browser: owner bootstrap, temporary-password change, login/logout,
   user administration, provider setup, model enablement, project request, and
   session revocation.
3. **Real desktop certification:** test Docker Desktop installation and
   first-run behavior on actual supported Windows and macOS machines, not only
   PowerShell CI and Linux-hosted Compose CI.
4. **Production deployment profile:** configure and test TLS/reverse proxy,
   firewall and egress policy, external secret management, monitoring, process
   supervision, scheduled backups, restore drills, upgrade strategy, and
   recovery procedures for a named hosting environment and domain.
5. **Runtime lifecycle:** define, deploy, monitor, update, and recover the
   Runtime worker for the intended deployment. The current Compose stack does
   not provision it.
6. **Agent/workflow completion:** finish end-to-end orchestration, tool
   authorization, human approvals, cancellation, quotas, failure recovery,
   and audit evidence before claiming these capabilities are complete.
7. **Release supply chain:** generate an SBOM and signed build provenance for
   a versioned release, then publish checksums and a reviewed release record.
8. **Repository governance:** configure main branch protection/rulesets and
   release permissions. The available GitHub connection cannot perform the
   required administrative settings changes.

## Release decision

**Do not label this repository 100% production-ready or publish a stable
release yet.**

The repository now has passing main-branch CI, security scanning, Windows
installer tests, and clean Docker Compose startup acceptance. The open gates
above require real operator credentials, actual Windows/macOS hosts, and a
specific production hosting environment. Close them with commit-specific
evidence and an explicit residual-risk review before creating a stable tag.
