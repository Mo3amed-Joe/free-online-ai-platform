# free-online-ai-platform (CLI: `free-ai`)

Install, run, update and manage [Free Online AI Platform](https://github.com/online-life/free-online-ai-platform) from npm. One package contains the API, the web console, database migrations and the `free-ai` command. No Docker.

```bash
npm install --global free-online-ai-platform
free-ai install --admin-database-url "postgresql://admin:PASSWORD@127.0.0.1:5432/free_ai_platform"
free-ai start
free-ai url
```

Requirements: Node.js 22+, npm and a PostgreSQL server you control (Linux, macOS or Windows). The CLI never installs PostgreSQL, never downloads AI models and never drops your database.

## Commands

`install`, `start`, `stop`, `restart`, `status`, `update`, `rollback`, `doctor`, `logs`, `config`, `backup`, `restore`, `migrate`, `url`, `api-url`, `version`, `uninstall`. Run `free-ai help` for options.

## Behavior and limits

- `start` launches a background supervisor that runs the API and web console and restarts either with exponential backoff if it crashes. It does not start at boot; use your OS service manager if you need that.
- `update` checks npm, takes a verified PostgreSQL backup (needs `BACKUP_DATABASE_URL`, a role with `BYPASSRLS`), stops services, installs the new version, migrates and restarts. On failure it reinstalls the previous version and tells you how to restore the backup. Database migrations are forward-only.
- Configuration, provider keys and project data live in the per-user data directory (`FREE_AI_HOME` overrides it) and survive updates and `uninstall` unless you pass `--purge`.
- The application refuses to run with a PostgreSQL superuser or `BYPASSRLS` role, because tenant isolation depends on row-level security.
- The Linux execution Runtime (`services/ai-runtime`) is not managed by this CLI.
- Status: pre-release. Not published to npm and not yet verified on clean Windows/macOS machines.

License: Apache-2.0.
