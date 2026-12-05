# Decision Log

- 2026-12-05 D-001: The master execution brief supersedes CLAUDE.md rule 13 (no tests). Tests are authorized. Source: `docs/CLAUDE-CODE-MASTER-EXECUTION.md` §1, §2.19.
- 2026-12-05 D-002: Main CI failure at `86a5509` classified as macOS runner capacity cancellation, not a code defect (job annotation).
- 2026-12-05 D-003: Merging PRs into `main` was denied by the session permission classifier; no workaround attempted. PR merges are left to the owner.
- 2026-12-05 D-004: Owner decision — paid models are allowed as an optional, separate "Paid" section (own opt-in, budget ceilings, dedicated agents, separate ledger). Free-first remains the default and the platform's foundation; no automatic fallback free→paid. CLAUDE.md rule 10 amended.
- 2026-12-05 D-005: CLAUDE.md rule 13 amended to authorize tests (see D-001).
- 2026-12-05 D-006: Removed 6 dead source files (zero references: tenant.middleware, session-token, event-envelope, settings.service, storage-policy, provider-neutral) and 5 unreferenced images (4 diagrams, free-ai-mark.png). Verified by typecheck, runtime typecheck, web build and tests. Kept apps/web logo SVGs: they are loaded dynamically via logo-${theme}.svg. Kept ADRs/specs: authoritative records even if not linked. Recoverable from git history.
