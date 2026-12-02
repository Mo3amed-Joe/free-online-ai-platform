# Free AI Platform — Current Status

Last verified: 2026-12-02  
Candidate commit: `6c24a6abd5537d8b54159b45b9a5a03c94bc5654`  
Release status: **PRE-RELEASE HARDENING — NO STABLE RELEASE TAG**.

## Verified in GitHub Actions

The hardening branch CI run [#40](https://github.com/online-life/free-ai-platform/actions/runs/46843006323) completed successfully on the candidate commit.

| Check | Result | Evidence |
|---|---|---|
| Gitleaks secret scan | PASS | CI security job |
| CodeQL JavaScript/TypeScript | PASS | [CodeQL run](https://github.com/online-life/free-ai-platform/actions/runs/46843006300) |
| Production dependency audit | PASS | [Dependency Audit run](https://github.com/online-life/free-ai-platform/actions/runs/46843006301) |
| Prisma validation, generation, migrations | PASS | CI #55 |
| API, web and Runtime builds | PASS | CI #40 |
| Vitest | 124 passed / 18 files | CI #40 |
| Node security, unit and web-startup tests | 10 passed | CI #40 |
| PostgreSQL API E2E | 3 passed | CI #40 |
| Install and PostgreSQL backup/restore E2E | 1 passed | CI #40 |
| Linux Bubblewrap sandbox acceptance | PASS | CI #40, privileged acceptance job |
| Unprivileged Runtime pairing/workspace/job/revocation acceptance | PASS | CI #40, privileged acceptance job |
| Container image build | PASS | CI #40 |
| Docker Compose configuration | PASS | CI #40 |
| Clean Docker Compose startup | PASS | CI #40; PostgreSQL, API and web health checks, bootstrap status endpoint and web root verified |

The ordinary unprivileged E2E invocation intentionally skips the two tests that require root to create an unprivileged OS identity and exercise Bubblewrap. CI runs those tests separately as root; both passed.

## Hardening work in the candidate branch

- Hardened CI and pinned security-sensitive GitHub Actions to commit SHAs.
- Added CodeQL, Gitleaks, automated production dependency auditing and Dependabot.
- Added a PostgreSQL-backed clean-install and backup/restore acceptance test using separate application and backup roles.
- Added PostgreSQL 16-compatible client tooling for backup/restore acceptance.
- Added Docker Compose local evaluation with PostgreSQL, API and web services, health checks, generated secrets, one-time bootstrap token and non-root application containers.
- Added a source release packager with checksum generation and tests for required legal/deployment files and excluded secret/internal paths.
- Hardened the Linux Runtime and Bubblewrap process sandbox; verified workspace confinement, process limits, pairing, job execution, cancellation and revocation.
- Added an authenticated live-provider smoke-test script. It has not been run against a real external provider because no operator credentials and test tenant/project were supplied.
- Rewrote installation, provider, backup/restore and operational documentation to distinguish tested behavior from unverified production behavior.
- Removed superseded integration plans, historical test reports and obsolete engine fixtures so maintained documentation and source describe the current generic provider and Runtime architecture.
- Removed unreviewed third-party skill material and replaced assets whose provenance could not be verified.

## Current product scope

- Remote provider support is limited to the documented OpenAI-compatible connector subset: chat completions, embeddings and model discovery.
- Streaming, image and audio inference are not supported by the current remote adapter.
- Agent and workflow components exist, but complete autonomous agent orchestration is not wired end-to-end through the product request path.
- Docker Compose is a local evaluation profile. It binds to loopback and does not provision public TLS, a hardened reverse proxy, a managed secret store, high availability, production monitoring or scheduled backup automation.
- The CI Compose acceptance verifies startup and health, not the complete interactive owner bootstrap, password-change and authenticated browser journey.

## Release gates still open

1. Real live inference through the gateway against at least one approved HTTPS provider/model, with usage reporting and a user-supplied test credential.
2. Authenticated browser acceptance for owner bootstrap, password change, user administration, provider setup, model enablement, project execution, logout and session revocation.
3. A deployment-specific internet-facing configuration with TLS, reverse proxy, secret management, firewall/network policy, process supervision and monitoring.
4. Backup, restore, upgrade and recovery exercise on the actual target deployment environment.
5. SBOM and signed release provenance attached to a versioned release.
6. Repository branch protection/ruleset and release permissions. The available GitHub connector does not expose the administrative write operation for these settings.
7. Explicit support certification for OS, PostgreSQL and container-runtime versions.

## Release decision

**Do not mark this candidate as a stable or internet-facing production release yet.** CI, security scans, PostgreSQL operational acceptance, Linux sandbox acceptance, container build and clean local Compose startup are green. The external-provider, authenticated-browser and deployment-specific gates above remain unverified.

A zero-vulnerability claim is not meaningful; each release must retain commit-specific scan evidence, test results and residual-risk review.
