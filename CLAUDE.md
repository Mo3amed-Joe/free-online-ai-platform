# Free Online AI Platform Engineering Instructions

## Project Identity

Free Online AI Platform is a general-purpose AI platform.
It is not tied to one programming language, project, industry,
database, model provider, or execution environment.

## Non-Negotiable Rules

1. Read `README.md`, `docs/STATUS.md` and the relevant code before editing.
2. Never change project scope without explicit authorization.
3. Never invent completed work, test results, or capabilities.
4. Never delete existing functionality without approval.
5. Never expose secrets, tokens, passwords, or API keys.
6. Never execute untrusted code with host root privileges.
7. Never allow agents to bypass permissions or user instructions.
8. Never connect agents directly to model providers.
9. All provider communication must pass through the approved gateway.
10. Paid models and paid services must not be routed or exposed.
11. Verify current pricing and licensing before enabling any service.
12. Every component needs explicit acceptance criteria.
13. Run the available build, type, dependency, and security validations after each implementation task. The owner has explicitly removed automated test files and suites; do not recreate them without approval, and document the resulting regression risk.
14. Report failures honestly.
15. Record incomplete work and unresolved risks.
16. Keep project contexts and files isolated.
17. Do not introduce microservices without an approved architectural decision.
18. Do not download model weights or activate providers without approval.

## Required Workflow

1. Inspect the requested scope.
2. Read relevant specifications.
3. Identify dependencies.
4. Propose the smallest safe implementation plan.
5. Implement only the approved scope.
6. Run build, type, dependency, and security checks.
7. Review changed files.
8. Report exact results.

## Required Completion Report

- Objective.
- Files inspected.
- Files created or modified.
- Implementation details.
- Commands executed.
- Validation commands executed.
- Validation results and any checks not available.
- Security considerations.
- Known limitations.
- Remaining work.

A task is not complete merely because code was written.
It is complete only after its acceptance criteria pass.

## Engineering Standards
Follow `README.md` and `docs/STATUS.md` (the current feature and limitation record).
The detailed specification and ADR documents were removed by the owner; the code and
`docs/STATUS.md` are the source of truth. Do not reintroduce specification documents
without approval.
Distribution and operation are npm-only (`packages/cli`, command `free-ai`); Docker is not used.
Do not download models, activate providers, or start services without explicit approval.
