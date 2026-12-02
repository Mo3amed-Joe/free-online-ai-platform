# Free AI Mr. Joe Platform Engineering Standards

Status: Project engineering baseline. These standards distinguish required design quality from the repository's current validation policy.

## 1. Purpose

These standards govern architecture, implementation, security, documentation, and changes across the platform.

Normative terms:
- MUST: mandatory.
- MUST NOT: prohibited.
- SHOULD: recommended unless an exception is documented.
- MAY: optional.

Exceptions require an approved Architecture Decision Record (ADR).

## 2. Reference frameworks

The project uses these as engineering references, not as certification claims:

- ISO/IEC 25010: software product quality.
- OWASP ASVS and OWASP Top 10: application security.
- NIST SSDF SP 800-218: secure development practices.
- C4 Model: architecture documentation.
- Domain-Driven Design: bounded contexts and domain ownership.
- OpenAPI: HTTP API descriptions.
- AsyncAPI: asynchronous interface descriptions when applicable.
- Semantic Versioning and Conventional Commits: versioning and change conventions.

## 3. Architecture principles

1. Modular Monolith first.
2. Separate control plane from execution plane.
3. Explicit module boundaries.
4. One authoritative owner for each domain aggregate.
5. No direct access to another module's private repository.
6. Cross-module calls use published application interfaces.
7. Events are versioned and consumers are idempotent.
8. Microservices require a documented business and operational reason.
9. No technology is accepted solely because it is popular.
10. Every architectural decision is documented.

## 4. Code standards

- TypeScript strict mode.
- No implicit any.
- Validate all untrusted inputs.
- Use explicit error types or stable error codes.
- Avoid circular dependencies.
- Avoid hidden global mutable state.
- Keep domain logic independent of frameworks.
- Keep infrastructure adapters outside the domain layer.
- Use dependency injection at composition boundaries.
- Keep functions and modules focused.
- Do not duplicate business rules.
- Do not introduce abstractions without a demonstrated need.

## 5. API standards

- Public APIs are versioned.
- Request and response schemas are explicit.
- Authentication and authorization are server-side.
- State-changing operations support idempotency where appropriate.
- Errors use stable machine-readable codes.
- Pagination is standardized.
- Sensitive data is never returned in error messages.
- API contracts must have explicit review criteria and validation evidence.

## 6. Data standards

- Every entity has an owner.
- Every project-owned record has project scope.
- Every state transition is validated.
- Database migrations are versioned.
- Data retention and deletion are documented.
- Audit events are protected against unauthorized modification.
- Timestamps are stored in UTC.
- Secrets are stored as references, not ordinary domain fields.

## 7. Security standards

- Deny by default.
- Least privilege.
- No secrets in source control.
- No secrets in logs.
- No untrusted code on the host.
- No unrestricted root execution for agents.
- No Docker socket exposure to untrusted workloads.
- Sandbox network access is denied by default.
- Resource limits are mandatory.
- Dependencies and images require provenance review.
- Sensitive operations require explicit authorization.

## 8. Verification policy

The product owner has explicitly directed that automated test files, test fixtures, and test runners must not be tracked in this repository. Contributors MUST NOT recreate them without a new explicit owner decision.

Current CI validation includes builds, type/static and syntax checks, dependency audit, source-secret scanning, documentation-link validation, installer syntax, package dry-run, Prisma validation/client generation, and Compose configuration. These checks are not regression, integration, browser, provider, migration, backup/restore, or sandbox acceptance tests.

A successful build is not proof of correctness. Every change must record which available validations were run, their exact commit, and any unverified behavior. Manual operational checks must use disposable isolated resources and must never target production or valuable user data.

## 9. Git standards

- Small, reviewable commits.
- Conventional Commit messages.
- No credentials or generated secrets.
- No model weights in source control.
- No local databases in source control.
- Architectural changes require ADR updates.
- Lockfiles must be committed when dependencies are approved.

## 10. Definition of Done

A change is complete only when:
1. Requirements and scope are documented.
2. Implementation and failure behavior are reviewed.
3. Available CI, static, security, dependency, and configuration checks pass.
4. Security implications are reviewed.
5. Documentation is updated.
6. Auditability is verified where applicable.
7. Unverified behavior and residual risks are recorded.
8. No unsupported production-readiness claim is made.

## 11. Required module artifacts

Each maintained module should contain:
- `README.md`
- `module-spec.md`
- `interfaces/` when external or cross-module contracts exist
- ownership declaration
- data ownership declaration
- security requirements
- explicit acceptance criteria as design requirements
