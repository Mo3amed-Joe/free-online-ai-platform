# Free AI Platform — Current Release Status

Last reviewed: 2026-12-02  
Main baseline: 0245cce94b990c33ba3f262c096775645b8338ec  
Current release status: **PRE-RELEASE — NO STABLE RELEASE TAG**.

This file distinguishes repository CI evidence from full product and
deployment acceptance. A green CI run does not certify live provider
connectivity, every supported host operating system, or an internet-facing
production deployment.

## Repository and CI baseline

The production-hardening PR was merged into main as commit
0245cce94b990c33ba3f262c096775645b8338ec. Immediately before merge, its
candidate commit passed:

- CI #56: build, unit, integration, PostgreSQL backup/restore, Linux sandbox,
  Docker image and clean Compose startup acceptance.
- CodeQL #38: passed.
- Dependency Audit #38: passed.
- Gitleaks: passed in the CI security job.

The merge commit itself did not have a separately recorded post-merge CI run
at the time of this review.

A follow-up installer PR is open:
[PR #9 — Cross-platform desktop setup and release readiness corrections](https://github.com/online-life/free-ai-platform/pull/9).
It adds a Windows PowerShell 7 installer, Windows first-run instructions,
macOS/Linux health-wait behavior, and clearer release/platform claims.
Its CI evidence must be read from the PR's current head, not inferred from the
main baseline above.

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
