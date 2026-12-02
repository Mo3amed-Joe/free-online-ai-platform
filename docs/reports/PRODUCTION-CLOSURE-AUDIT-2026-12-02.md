# Production Closure Audit — 2026-12-02

Repository: `online-life/free-ai-platform`
Reviewed branch: `main`
Reviewed commit: `db13037862a4c531f8a755274d33accf76892c15`
Review mode: remote source/configuration inspection through the connected GitHub repository.
Execution limitation: this review did not execute the repository in a local runtime. Historical test results below are reported as historical evidence, not as fresh verification.

## Executive decision

**NOT READY TO LABEL AS A STABLE OR PRODUCTION RELEASE.**

The repository contains a substantial working codebase: Node.js/TypeScript API, browser UI, PostgreSQL/Prisma persistence, tenant/project scoping and RLS migrations, authentication/session handling, provider routing, and a separately bounded Runtime. The existing README correctly discloses that the project is not production-ready.

No claim of "zero vulnerabilities" or "zero bugs" is supportable. The review found release-engineering, CI coverage, provenance, installation, and operational-hardening gaps that must be closed and then verified.

## Confirmed findings

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| PC-001 | Blocker | Source release archive omits the project's `LICENSE` and `NOTICE`. | `scripts/build-release-package.sh` archives selected roots but does not include either file. The release-package test does not assert that they exist in the archive. |
| PC-002 | High | Source release archive includes all of `docs/`, including internal integration plans, historical audit reports, remediation plans, and internal notes. | Builder includes `docs` wholesale. |
| PC-003 | High | Public repository contains five SVG brand assets whose provenance was explicitly recorded as unverified. | `docs/reports/FINAL-AUDIT-REPORT.md`; the five `apps/web/assets/free-ai-platform-*.svg` assets are named. |
| PC-004 | High | Public repository contains a 79-entry skill catalog where every entry is marked `license_status: unverified` and `security_status: pending_review`; it also exposes local absolute source paths. | `skill-registry/catalog.json`; the audit report explicitly recommends excluding `skill-registry/` pending review. |
| PC-005 | High | CI does not execute the complete Node test suite, PostgreSQL E2E tests, migrations against a least-privilege database role, or Runtime build/typecheck. | `.github/workflows/ci.yml` runs install, Prisma validate/generate, API build/typecheck, web typecheck/build, and Vitest only. |
| PC-006 | High | The current main branch has no branch protection and the repository has no rulesets. | GitHub branch metadata reports `protected: false`; rulesets endpoint returns an empty list. |
| PC-007 | High | Security automation is incomplete. The workflow contains no CodeQL, dependency review, secret scan, container scan, or SBOM generation. | Current `.github/workflows/` contains only `ci.yml`; recursive repository tree contains no Dependabot, CodeQL, Semgrep, Trivy, or SBOM workflow/config. |
| PC-008 | High | Installation is a local-development procedure, not a complete reproducible deployment. | Installation docs explicitly say no Dockerfile/Compose support, no supported OS/PostgreSQL matrix, no production service lifecycle, no TLS provisioning, and no upgrade rollback. |
| PC-009 | High | The release package is not a complete supported distribution. It requires Node/pnpm and registry access, does not install/manage services, and does not provide a production upgrade/rollback path. | `docs/13-operations/installation-backup-restore.md`. |
| PC-010 | Medium | Two Node security tests can pass without testing the target code because import failures are converted into `assert.ok(true)`. | `tests/unit/layer-01/security.test.mjs` and `tests/security/layer-01/isolation.test.mjs`; GitHub code search also finds the same fallback in `scripts/build-layer-01.sh`. |
| PC-011 | Medium | Existing CI actions are referenced by mutable major-version tags rather than immutable commit SHAs. | `.github/workflows/ci.yml` uses `actions/checkout@v4`, `pnpm/action-setup@v4`, and `actions/setup-node@v4`. |
| PC-012 | Medium | Runtime sandbox E2E tests are conditional on root/Linux and may be skipped in ordinary non-root CI runners. | `tests/e2e/process-sandbox.test.mjs` and `tests/e2e/runtime-workspace-flow.test.cjs`. |
| PC-013 | Medium | Existing evidence does not establish live external provider inference or production TLS/reverse-proxy operation. | `docs/STATUS.md` and the final audit/readiness reports explicitly mark these as unverified. |
| PC-014 | Medium | Secret encryption records a key version but has no demonstrated key-ring/rotation migration path. Losing or replacing the master key can make existing provider credentials unreadable. | `apps/api/src/modules/secrets/encryption.ts`; installation docs warn that the master key must remain stable. |
| PC-015 | Medium | The API's rate limiter is in-process memory state; it is not coordinated across replicas or restarts. | `apps/api/src/main.ts` uses a process-local `Map` for request counters. |

## Positive controls observed

- Public self-registration is disabled.
- Authentication uses persisted sessions, hashed opaque session tokens, HttpOnly cookies, CSRF token checks, Origin validation, password-change enforcement, lockout logic, and session revocation.
- Password hashing uses Node scrypt with random salt and timing-safe comparison.
- Tenant context is applied within Prisma transactions; documentation states tenant tables use FORCE ROW LEVEL SECURITY.
- Historical verification records 13 migrations applied to disposable PostgreSQL databases, with application E2E run using a non-superuser/non-BYPASSRLS role.
- Provider routing enforces a verified-free/self-hosted policy in the gateway; provider URLs are validated and the default HTTP(S) transport pins a resolved public destination and rejects redirects.
- Runtime process execution uses argv-based spawning, Bubblewrap, resource limits, a networkless default tool profile, and refuses to run as root.
- `.env` files and common secret/key artifacts are ignored by Git; `.env.example` contains placeholders.
- The README prominently states that production readiness and live-provider inference are not verified.

## Required closure gates

1. Make the source distribution legally and operationally complete: include LICENSE/NOTICE, publish only curated public documentation, exclude unresolved internal material, and test the archive manifest.
2. Resolve or remove unverified public assets and the unverified skill catalog from the distributable/public surface until provenance and license review are complete.
3. Replace false-positive security tests with tests that fail when their target module cannot be loaded.
4. Extend CI to build/typecheck every package, run all applicable unit/contract/integration/E2E suites against disposable least-privilege PostgreSQL roles, and make required security checks visible.
5. Add CodeQL, dependency review, secret scanning, dependency/license reporting, container scanning when images exist, and SBOM/provenance for releases.
6. Configure GitHub branch protection/rulesets requiring review and successful checks. This requires repository settings access not exposed by the current connected GitHub tools.
7. Deliver and test a supported installation/deployment path, health checks, backups/restores, upgrades, rollback, TLS/reverse-proxy guidance, and secret/key recovery.
8. Define provider integration acceptance using a controlled test account/model and prove successful inference without violating the free-only policy.
9. Test sandbox boundaries and Runtime lifecycle in the actual supported host/container environments; explicitly document the trust model for any network-enabled engine profile.
10. Publish a versioned release only after all blockers are closed and CI/release evidence is attached.

## Scope and confidence

This was a repository/configuration review, not a penetration test, code execution session, legal opinion, or proof of absence of vulnerabilities. The findings above are tied to the exact commit reviewed. Historical reports are useful evidence but must be rerun against the current commit before a release is declared stable.
