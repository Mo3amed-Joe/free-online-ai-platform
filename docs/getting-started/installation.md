# Installation and first run

Free AI Platform is currently in pre-release hardening. The Docker Compose
path below is intended for local evaluation. Do not expose it directly to the
public internet or treat it as a production deployment recipe.

## Recommended: Docker Compose

Requirements:

- Docker Engine or Docker Desktop with Compose v2.
- OpenSSL.
- 4 GB RAM available to Docker (8 GB recommended for the first build).

From a clean machine:

```bash
git clone https://github.com/online-life/free-ai-platform.git
cd free-ai-platform
bash scripts/docker-setup.sh
```

The setup script generates a private `.env` with random database passwords,
a one-time owner bootstrap token, and a 32-byte encryption master key. It
builds the application image, starts PostgreSQL, applies migrations, and
starts the API and web console.

Wait for health checks:

```bash
docker compose ps
curl --fail --silent --show-error http://127.0.0.1:3000/api/v1/health
curl --fail --silent --show-error http://127.0.0.1:4173/health
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Read the bootstrap token
from the private local file with:

```bash
grep '^BOOTSTRAP_TOKEN=' .env
```

Enter it in the one-time owner setup screen. The platform generates a random
username and temporary password; save them securely, sign in, and immediately
set your own password. After bootstrap, remove the token from `.env` and
recreate the API container:

```bash
sed -i '/^BOOTSTRAP_TOKEN=/d' .env
docker compose up -d --force-recreate api
```

Keep the exact `SECRETS_MASTER_KEY` from `.env` backed up securely. Losing
it makes stored provider credentials unreadable. Do not commit `.env`.

See the complete [Docker Compose guide](docker-compose.md) for provider
configuration, daily operations, persistence, upgrades, and troubleshooting.

## Manual source installation

### Requirements

- Node.js 22 or newer.
- pnpm 9.12.0 (the version pinned in `package.json`).
- PostgreSQL 16 or newer recommended; other versions are not yet certified.
- Bash-compatible shell.
- Linux, Bubblewrap, and `prlimit` for the separate sandboxed Runtime
  process. Runtime refuses to run as root.

Redis is not required by the current API/web application. The manual source
path runs the API and web server as separate Node.js processes.

### Get the source

```bash
git clone https://github.com/online-life/free-ai-platform.git
cd free-ai-platform
pnpm install --frozen-lockfile
```

### Provision PostgreSQL

Use a disposable local database for first-time evaluation. Do not use a
production or valuable database.

As a PostgreSQL administrator, create a dedicated application role that is
neither a superuser nor `BYPASSRLS`:

```sql
CREATE ROLE freeai_app LOGIN NOSUPERUSER NOBYPASSRLS;
CREATE DATABASE free_ai_platform OWNER freeai_app;
\connect free_ai_platform
ALTER SCHEMA public OWNER TO freeai_app;
\password freeai_app
```

The application role must own the schema used by migrations. PostgreSQL
superuser and `BYPASSRLS` roles bypass row-level security and must not be used
by the running API. See the
[database operations guide](../13-operations/installation-backup-restore.md)
for the separate backup/restore role requirements.

### Configure environment

Create a private environment file:

```bash
cp .env.example .env
chmod 600 .env
```

Set:

- `DATABASE_URL`: PostgreSQL URL for the dedicated app role.
- `BOOTSTRAP_TOKEN`: unique random value of at least 32 characters.
- `SECRETS_MASTER_KEY`: base64 encoding of exactly 32 random bytes.
- `WEB_ORIGIN`: browser origin, default `http://127.0.0.1:4173`.
- `API_BASE_URL`: API origin, default `http://127.0.0.1:3000`.

Generate values without putting them into shell history:

```bash
openssl rand -hex 32
openssl rand -base64 32
```

The first value can be used as the bootstrap token; the second as
`SECRETS_MASTER_KEY`. Keep the encryption key unchanged and backed up.
Provider API keys are entered through the authenticated console, not
`.env`.

Node.js does not automatically load `.env`. Load it in each terminal that
runs the installer or a service:

```bash
set -a
. ./.env
set +a
```

The installer currently requires `BOOTSTRAP_TOKEN` each time it is run, even
after the initial owner has been created. Remove the token from the long-lived
API environment after bootstrap.

### Validate, migrate, and build

```bash
bash scripts/install-local.sh
```

This validates prerequisites, installs locked dependencies if missing,
validates/generates Prisma, applies migrations, and builds API, web, and
Runtime. It changes the configured database. Use only the disposable local
database for initial setup. It does not start services or complete owner
bootstrap.

### Start API and web

In separate terminals, load the same private environment and start the API:

```bash
set -a; . ./.env; set +a
pnpm api:start
```

Start the web console in another terminal:

```bash
set -a; . ./.env; set +a
pnpm web:start
```

Local endpoints:

- Web: [http://127.0.0.1:4173](http://127.0.0.1:4173)
- API: [http://127.0.0.1:3000](http://127.0.0.1:3000)
- Health: [http://127.0.0.1:3000/api/v1/health](http://127.0.0.1:3000/api/v1/health)
- OpenAPI: [http://127.0.0.1:3000/api/v1/openapi.json](http://127.0.0.1:3000/api/v1/openapi.json)

Complete owner bootstrap in the web console, copy the one-time generated
username/password, sign in, and change the temporary password. Public
self-registration is disabled.

## Configure an external provider

The current remote connector supports OpenAI-compatible HTTPS APIs. In the
authenticated console:

1. Open **Providers** and add an `OPENAI_COMPATIBLE` provider.
2. Enter the provider's official HTTPS base URL (usually ending in `/v1`),
   Bearer authentication, and its API key.
3. Save and run **Test connection** to validate authentication and discover
   model identifiers.
4. Review the provider's pricing and privacy documentation. Mark a model as
   `VERIFIED_FREE` only when its free-tier terms are verified; unknown pricing
   is not treated as free.
5. Configure the model's capabilities, context/output limits, privacy approval,
   and official documentation URL. Enable only after the platform policy
   checks pass.
6. Create a project and run a small test request.

Provider keys are encrypted at rest using `SECRETS_MASTER_KEY`. They are not
returned in provider-list responses. The adapter supports chat completions,
embeddings, and model discovery; it does not currently support streaming,
image/audio inference, or every provider-specific API dialect.

To verify a real request through the platform gateway after configuration,
use the [live provider smoke test](../13-operations/provider-setup-and-execution.md#live-gateway-smoke-test).
This sends a real request to your configured provider and may incur usage
charges. Use a low-cost/verified-free model and a non-sensitive prompt.

## Tests

For the full local test pipeline:

```bash
pnpm prisma:validate
pnpm typecheck
pnpm web:typecheck
pnpm api:build
pnpm runtime:typecheck
pnpm web:build
pnpm test
```

Database-backed E2E tests require disposable PostgreSQL databases and separate
application/backup roles. Read the
[testing strategy](../12-testing/testing-strategy.md) before running them.
Never point E2E tests at production data.

## Runtime setup

The Runtime is a separate Linux process and refuses to run as root. It
requires Bubblewrap and `prlimit`; its pairing token, API URL, device
identity, and workspace paths must be configured according to the
[Runtime operations guide](../13-operations/operations-design.md). The
Docker Compose quick start does not start a Runtime worker.

## Troubleshooting

- **Database connection failed:** check `DATABASE_URL`, PostgreSQL health,
  and that the API role is not a superuser or `BYPASSRLS`.
- **Bootstrap unavailable:** confirm the token is present and the setup
  singleton has not already been completed.
- **Provider test fails:** verify HTTPS base URL, compatible API path, key,
  model identifier, DNS/egress rules, and provider quota.
- **Provider key decryption fails:** restore the original
  `SECRETS_MASTER_KEY`; a newly generated key cannot decrypt old values.
- **Port conflict:** change the local bind/port configuration and keep
  `WEB_ORIGIN` and `API_BASE_URL` consistent.
