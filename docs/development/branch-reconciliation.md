# Branch reconciliation: audit branch and PR #54

Read-only inspection of GitHub on 2026-12-05. Nothing here has been merged, rebased or force-pushed.

| Branch | Base | State |
| --- | --- | --- |
| `claude/comprehensive-platform-audit-810r4m` | `main` (`86a5509`) | 0 commits behind `main`; ahead by the audit work (see `git log origin/main..`) |
| `feat/native-runtime-no-docker-2026-12-03` (PR #54) | `main` | Open, not draft, `mergeable_state: unstable`; 68 files, +2613/−1729 |

## What PR #54 changes

- **Deployment:** removes `Dockerfile`, `compose.yaml`, `.env.docker.example`, the Docker setup scripts and `docker/postgres/init`; replaces them with native Node.js services and an externally managed PostgreSQL. CLI, desktop, CI and installation docs are rewritten for that.
- **Backend:** adds migrations `0016`–`0022` (quota ledger, usage attribution, credential fingerprint, provider-wide quota windows, fallback idempotency, persistent conversations, usage measurement) and a `provider-quota-ledger.service.ts`.
- **CI on its head commit:** macOS desktop packaging and validation fail, and CodeQL reports 3 new alerts (2 high, 1 medium) in code the PR changes. Dependency audit, secret scan and the Windows/Linux packaging pass.

## Conflicts with the audit branch

| Area | Audit branch | PR #54 | Consequence |
| --- | --- | --- | --- |
| Migration `0016` | `0016_provider_quota_ledger` | a different `0016_provider_quota_ledger` | Same number and name, different SQL. Both cannot ship |
| Migrations `0017`/`0018` | `0017_project_api_tokens`, `0018_conversations` | `0017_provider_usage_actor_attribution`, `0018_provider_usage_credential_fingerprint` | Number collision; a database that applied one set cannot apply the other |
| Conversations | `0018_conversations` and `conversation.service.ts` | `0021_persistent_conversations` | Two competing designs |
| Quota | `quota-ledger.ts`, atomic reserve/settle/release | `provider-quota-ledger.service.ts`, windows and fallback idempotency | Two competing designs; PR adds idempotency and credential fingerprints that the audit branch lacks |
| Gateway, adapter, schemas, `main.ts`, web `main.js` | Streaming, native adapters, compat endpoints, MCP, tokens | Modified in both | Textual conflicts on merge |
| Installation | Docker Compose documented as the supported path | Docker removed | The docs on each branch contradict the other |

## Plan (to be approved before any merge)

1. **Decide the deployment target.** Native-only, Docker-only, or both as separate install targets. Until decided, neither branch's installation docs should be treated as final.
2. **Pick one quota and conversation design.** Compare the two on a real PostgreSQL: the PR's idempotency and measurement columns against the audit branch's conditional-update reservation. Keep the stronger parts of each; do not ship two ledgers.
3. **Renumber, never rewrite.** Migrations that have not been applied anywhere can be renumbered into one strictly ordered series. Any migration applied to a real database must keep its number.
4. **Fix the PR's CodeQL alerts and the macOS packaging failure** before it is considered for merge.
5. **Rebase or merge one branch onto the other in a scratch branch**, run the full suite and the PostgreSQL acceptance runs there, then open a single pull request to `main`.

Nothing above has been executed.
