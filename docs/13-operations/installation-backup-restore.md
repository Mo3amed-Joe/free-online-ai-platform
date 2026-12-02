# Local installation, backup, and restore

## Requirements

- Linux or a compatible development host, Node.js 22+, pnpm, PostgreSQL client tools, and access to a PostgreSQL database for the source-based installation path.
- A dedicated unprivileged account for the API and Runtime. The Runtime refuses to run as root.
- A one-time owner bootstrap token with at least 32 characters and a 32-byte base64-encoded `SECRETS_MASTER_KEY`. Generate and store both through the deployment secret manager; do not commit them or put them in shell history.

The Docker Compose setup scripts provide a local-evaluation application stack. The npm CLI is the intended end-user installer after its first stable publication; the package is not published yet. Windows/macOS container installation does not provide native Runtime sandbox support; see [current release status](../STATUS.md).

## Database roles (required)

Tenant tables use `FORCE ROW LEVEL SECURITY`. PostgreSQL skips RLS entirely for `SUPERUSER` and `BYPASSRLS` roles, so the role used matters for both security and correctness:

| Purpose | Role attributes | Used by |
| --- | --- | --- |
| Application | `LOGIN`, owns the schema; **not** `SUPERUSER`, **not** `BYPASSRLS` | API and application migrations |
| Backup / restore | `LOGIN`, `BYPASSRLS` (plus `CREATEDB` only if it creates targets) | `backup-postgres.sh`, `restore-postgres.sh` |

Running the API as a superuser silently disables tenant and project isolation at the database layer. Keep backup-role credentials separate from application credentials. The backup and restore scripts check for the required role attributes and fail before proceeding when the role is insufficient.

`pg_dump` cannot read FORCE-RLS tables without `BYPASSRLS`, and `pg_restore` cannot write them. Keep the backup role's credentials separate from the application's.

## Install and upgrade

For the source-based installation path, provide `DATABASE_URL`, `BOOTSTRAP_TOKEN`, and `SECRETS_MASTER_KEY` through the environment and run `scripts/install-local.sh`. The script validates prerequisites, installs locked dependencies when absent, validates and generates Prisma, applies migrations, and builds the API, web application, and Runtime. It does not start services or complete owner bootstrap. Configure the API service using the deployment's secret manager, start it under the dedicated account, complete the one-time owner bootstrap, then verify the health endpoint. The bootstrap response presents generated credentials once; the owner must change the temporary password before normal API access.

For upgrades, back up first, deploy the versioned source, and review migration compatibility before applying migrations. A transactional release-archive upgrade and rollback flow is not yet certified; see [npm CLI distribution](../NPM-CLI.md).

The web preview reads `API_BASE_URL` at server startup and exposes it through a non-secret, no-store `/config.js` response. The same value determines the browser Content Security Policy `connect-src`. For local use it defaults to `http://127.0.0.1:3000`. Behind a same-origin reverse proxy, set `API_BASE_URL=` (empty) and route the platform's `/api/` and `/health` paths to the API; set `WEB_ORIGIN` on the API to the public web origin. For a separate API origin, use its HTTPS origin in `API_BASE_URL` and configure the matching `WEB_ORIGIN`. Do not configure browser access to an arbitrary provider URL.

Build a reproducible source distribution with `scripts/build-release-package.sh [output-directory]`. It creates a versioned `.tar.gz` and SHA-256 sidecar, normalizes archive timestamps/ownership, includes `LICENSE`, `NOTICE`, Docker deployment files, and curated user/developer guides, and excludes local environments, credentials, dependency caches, model weights, build output, unreviewed skill content, and internal audit/planning reports. The archive still requires Docker Engine/Compose or Node.js/pnpm and dependency-registry access; it is not a self-contained binary installer and does not provision TLS or an operating-system service manager. Validate the digest from the output directory with `sha256sum -c free-ai-platform-<version>.tar.gz.sha256`.

## Backup

Run `DATABASE_URL=... scripts/backup-postgres.sh /secure/path/free-ai-YYYYMMDD.dump`. The PostgreSQL custom-format dump is validated with `pg_restore --list`, created without overwrite, and restricted to owner access (`0600`). Store it outside the application workspace with encryption and retention controls appropriate to the deployment. The temporary libpq service file is private and removed on exit; connection secrets are not printed.

## Restore

Create a new, verified-empty PostgreSQL database. Set `RESTORE_DATABASE_URL` to that target and `RESTORE_CONFIRM_EMPTY=I_HAVE_VERIFIED_EMPTY_TARGET`, then run `scripts/restore-postgres.sh /secure/path/free-ai-YYYYMMDD.dump`. Restore refuses targets with user relations, non-extension functions, or custom schemas; it never runs `--clean` or `--create`. Validate application health and migration state before directing traffic to the restored deployment. Recovery to a pre-existing database is intentionally not supported by this script.

## Validation limits

The current repository intentionally contains no tracked automated test suite or test fixtures. CI performs build, type/static, source-security, dependency, installer-syntax, documentation-link, package dry-run, Prisma, and Compose configuration validation only. These checks do not prove clean-host installation, migration behavior, backup/restore correctness, browser workflows, or Runtime sandbox behavior. Those operational capabilities must not be advertised as verified until separately exercised on disposable, isolated infrastructure and recorded with commit-specific evidence.

## Production limits

The source distribution and database migration/backup scripts do not install an OS service manager, provision TLS, configure a production secret manager, start provider services, or provide a certified rollback and data-preserving uninstall lifecycle. Docker Compose is a local-evaluation profile, not a complete internet-facing production deployment.
