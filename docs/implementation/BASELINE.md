# Baseline — 2026-12-05

Branch: `claude/comprehensive-platform-audit-810r4m` (fast-forwarded to origin; contains docs-only commits over main).
`origin/main` HEAD: `86a5509` (unchanged since the audit). Working tree clean before this file.
Environment: Node v22.23.5, pnpm 9.12.0, local PostgreSQL 16 client present (server availability to be confirmed for DB tests).

## Local validation (before any code edit)

| Command | Result | Note |
|---|---|---|
| `pnpm install --frozen-lockfile` | PASS | |
| `pnpm prisma:generate` | PASS | |
| `pnpm prisma:validate` | PASS with `DATABASE_URL` set; FAIL without | Env var required by schema `env("DATABASE_URL")`; not a defect, but scripts should document it |
| `pnpm typecheck` | PASS after `@free-ai/shared` is built; FAIL on fresh clone | Root `typecheck` does not build `@free-ai/shared` first (unlike `api:build`) — real defect, fix in T1 |
| `pnpm web:typecheck` / `web:build` / `api:build` / `runtime:typecheck` | PASS | |
| `pnpm audit --prod` | PASS (no known vulnerabilities) | |

## GitHub CI on main `86a5509`

- Workflow `CI` concluded `failure`. Only non-success job: **Desktop package validation (macos-latest) = cancelled**, annotation: "The job was not acquired by Runner of type hosted even after multiple attempts … capacity constraints". Build/type/config, secret scan, Windows/Ubuntu desktop and Windows installer jobs all passed. CodeQL and Dependency Audit passed.
- Conclusion: the main-branch CI "failure" is a runner-availability cancellation, **not** a code defect. Fix is a re-run / a retry policy, not a code change.

## Open PRs (checked live)

| PR | Head | State | Checks | Notes |
|---|---|---|---|---|
| #50 desktop pinned CLI, no shell | `fe79082` | clean, mergeable, 1 file +66/-25 | all green | Reviewed diff: removes `shell: true`, pins CLI to desktop version. Merge attempt was **denied by the permission classifier**; needs owner action. |
| #42 desktop packaging | `f6b1b38` | dirty (base `57bc184`, stale) | green | Needs rebase; likely superseded by main |
| #52 quota ledger foundation | `362daa7` | dirty (base `918cb1f`) | **Build/type/config job failed** | Needs rebase + fix before merge |
| #54 native runtime, no Docker | `88c0cfe` | mergeable, unstable, 68 files +2613/-1729 | macOS packaging failed; CodeQL check run failed (analysis job passed) | Topology change; blocked on ADR-0010 |
| #2–#7, #20 Dependabot | — | open | not individually reviewed yet | #7 is a Prisma major bump (6→7): migration risk |

## Policy conflict to record

`CLAUDE.md` rule 13 states the owner removed tests and they must not be recreated without approval. `docs/CLAUDE-CODE-MASTER-EXECUTION.md` (owner-supplied, §1/§2.19) explicitly authorizes tests and supersedes that rule. Treated as owner approval; `CLAUDE.md` should be amended accordingly (tracked in MASTER-TRACKER, T1).
