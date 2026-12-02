# Free AI Platform — Current Release Status

Last reviewed: 2026-12-02  
Main baseline: 05f73b4ddfeab0be630b4eca60cd4e6b34c9948e  
Current release status: **PRE-RELEASE — NO STABLE RELEASE TAG**.

This status separates repository CI evidence from complete product and
deployment acceptance. Green CI does not certify live provider connectivity,
every supported host operating system, or internet-facing production readiness.

## Repository and CI baseline

The cross-platform Compose installer hardening was merged through
[PR #9](https://github.com/online-life/free-ai-platform/pull/9) as
`be91dc7fb29c9029e9b9ef6a8b13a8f597a16ba0`.

The branded system installer and `free-ai` management CLI were merged through
[PR #11](https://github.com/online-life/free-ai-platform/pull/11) as
`05f73b4ddfeab0be630b4eca60cd4e6b34c9948e`. This adds one-command Linux/macOS
and Windows installation, managed application directories, command-line
operations, and a gradient SVG wordmark. It is an application installation,
not an npm package installation.

Before merge, PR #11's exact head
`ec344b5bbde932ff44e3b6b3e42958cb46b638a7` passed all required checks:

- Build, unit, integration, PostgreSQL, Linux sandbox and Compose acceptance: PASS.
- Windows PowerShell installer validation: PASS.
- Secret/source scan: PASS.
- CodeQL: PASS.
- Production dependency audit: PASS.

The post-merge main validation run against
`05f73b4ddfeab0be630b4eca60cd4e6b34c9948e` completed successfully:
CI run 46900734979, CodeQL run 46900735142, and Dependency Audit run
46900735546 all passed.

## Product expansion direction (2026-12-02)

The approved product direction now includes a publishable npm CLI/SDK, Tauri-based desktop apps for Windows/macOS/Linux, expanded native provider adapters, quota-aware free routing, local inference integrations, and transparent usage accounting. The detailed scope and acceptance criteria are in [Product Expansion Specification](PRODUCT-EXPANSION-SPEC.md) and [Roadmap](ROADMAP.md).

These are planned deliverables, not implemented capabilities. The repository root remains a private pnpm workspace; no npm package has been published, and no native desktop app currently exists. Do not advertise npm installation or desktop downloads until versioned artifacts are built, tested, signed, and published.

The 100-trillion-token figure is an aggregate ambition only. Hosted provider quotas are controlled by third parties and can change; local inference is limited by user hardware. The platform must report hosted-free, local, and trial/paid usage separately and must not claim guaranteed or unlimited free tokens.

## Release decision

**Do not publish a stable or internet-facing production release yet.**

The system installer provisions the current Docker Compose local-evaluation
stack (PostgreSQL, API and web console) with loopback-only published ports.
It defaults to the moving `main` branch because no stable signed release tag
has been published. Do not treat this moving channel as reproducible
production software. The isolated Runtime worker remains Linux-only and is
not installed or started by the Compose installer.

## Current product capabilities

- Owner bootstrap, server-managed browser sessions, tenant/project APIs, and
  permission-checked project access are implemented and covered by focused
  tests.
- Provider/model administration and central routing support the generic
  OPENAI_COMPATIBLE remote HTTPS connector and the LOCAL_OPENAI_COMPATIBLE
  connector for loopback services or the explicitly allowlisted Docker host
  gateway. The UI includes cloud presets and local Ollama/LM Studio presets.
- The current remote adapter supports compatible chat completions, embeddings,
  and model discovery. It is not a dedicated native integration for every
  provider brand.
- Model selection enforces enabled/available state, privacy approval, and
  free/self-hosted policy metadata. Unknown pricing is not considered free.
- A Linux Runtime client supports pairing, heartbeat, workspace operations,
  and explicitly approved Bubblewrap process execution when its host
  prerequisites and local bindings are configured.
- Agent and workflow components exist, but full autonomous agent
  orchestration is not complete end-to-end through the project request path.

## Installation and operating-system support

The repository includes Dockerfile and Docker Compose configuration for the
API, web console, and PostgreSQL. Published ports bind to loopback only.

- Linux: Bash setup script and Docker Engine/Compose v2.
- macOS: Bash setup script and Docker Desktop/Compose v2.
- Windows 10/11: PowerShell 7 setup script and Docker Desktop using WSL 2
  with Linux containers.
- The Windows installer CI job validates PowerShell syntax, random secret
  generation, the 32-byte encryption key, restrictive .env ACL behavior, and
  non-overwrite behavior using a mocked Docker command.
- The Linux CI job exercises the Bash installer through clean Docker Compose
  startup and API/web health checks. The API container maps the Docker host
  gateway for explicitly configured local model servers.
- The Bash setup path waits for API and web health checks. Linux CI exercises
  the installer-backed Compose startup.

These paths provide a local evaluation stack. Windows/macOS host installation
does not make the separate Runtime worker native on those operating systems.
The Runtime currently requires Linux, Bubblewrap, and prlimit, and Compose
does not start a Runtime worker. Native Windows/macOS Runtime parity is not
certified.

## Verified before stable release

The previous hardening pipeline reported:

- Prisma validation, client generation, and migrations passed.
- API, web, and Runtime builds passed.
- Vitest: 124 passed across 18 files.
- Node security/unit/web-startup checks: 10 passed.
- API/auth/project E2E: 3 passed.
- Clean install and PostgreSQL backup/restore E2E: 1 passed.
- Linux Bubblewrap sandbox and unprivileged Runtime workspace/job/revocation
  acceptance passed.
- Docker image build, Compose validation, and clean PostgreSQL/API/web startup
  acceptance passed.

The new cross-platform installer PR has separate CI runs and must pass on its
latest commit before merge. Do not use results from an earlier PR head as
evidence for a later commit.

## Open release gates

1. Run a successful real inference request through the authenticated gateway
   against at least one approved external HTTPS provider/model. This requires
   an operator-supplied provider key, tenant, project, and enabled model.
2. Complete authenticated browser acceptance from a clean install: owner
   bootstrap, temporary-password change, login/logout, user administration,
   provider setup, model enablement, project request, session revocation.
3. Certify Docker Desktop installation and first-run behavior on actual
   Windows and macOS hosts, in addition to CI script tests.
4. Define and test a supported OS/container/PostgreSQL matrix, including
   upgrades and recovery.
5. Complete the production deployment profile: TLS/reverse proxy, firewall
   and egress policy, external secret management, monitoring, process
   supervision, scheduled backups, restore drills, and recovery procedures.
6. Integrate and acceptance-test the Runtime lifecycle for the intended
   deployment. The current Compose stack does not provision a Runtime worker.
7. Complete end-to-end agent and workflow execution, tool policy, approvals,
   cancellation, quotas, and failure recovery before advertising these as
   complete product capabilities.
8. Attach an SBOM and signed provenance to a versioned release.
9. Configure main branch protection/rulesets and release permissions.
   The available GitHub connector does not expose the required administrative
   write action.

## Release decision

**Do not publish a stable or internet-facing production release yet.**

The hardening work substantially improves repository security, Linux
execution isolation, database operations, and local Compose startup. It does
not yet prove the complete end-user product journey or deployment-specific
production readiness. Release only after the open gates above are closed
with commit-specific evidence and an explicit residual-risk review.
