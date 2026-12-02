# Quick installation with Docker Compose

This is the simplest supported local evaluation path. It runs PostgreSQL, the
API, and the web console in containers. It binds published ports to loopback
only and creates a dedicated PostgreSQL application role that is neither a
superuser nor `BYPASSRLS`.

This setup is for local evaluation and development. It does not provision TLS,
a public reverse proxy, production backups, an external secret manager, or
high availability. Do not expose these ports directly to the public internet.

## Requirements

- Docker Engine or Docker Desktop with Compose v2.
- OpenSSL.
- At least 4 GB RAM available to Docker; 8 GB is recommended for builds.
- Internet access to pull the base images and install locked packages.

## Start

Clone the repository and run:

```bash
git clone https://github.com/online-life/free-ai-platform.git
cd free-ai-platform
bash scripts/docker-setup.sh
```

The setup script creates a private `.env` (permissions `0600`) containing
fresh random database passwords, a one-time bootstrap token, and a 32-byte
secret-encryption key. It does not print those values and never overwrites an
existing `.env`. Keep a secure backup of `.env`: losing
`SECRETS_MASTER_KEY` makes stored provider credentials unreadable.

The first image build may take several minutes. Follow startup and migration
logs:

```bash
docker compose logs -f api web
```

Wait until both API and web report healthy:

```bash
docker compose ps
curl --fail --silent --show-error http://127.0.0.1:3000/api/v1/health
curl --fail --silent --show-error http://127.0.0.1:4173/health
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Complete the one-time
owner bootstrap using the token from your private `.env`. The platform
generates a one-time username and temporary password; copy them securely,
sign in, and immediately choose your own password. The bootstrap screen does
not save the credentials in browser storage. After successful owner creation,
remove `BOOTSTRAP_TOKEN` from the API container environment by deleting it
from `.env` and recreating the API service:

```bash
# Keep a secure backup of .env before editing it.
sed -i '/^BOOTSTRAP_TOKEN=/d' .env
docker compose up -d --force-recreate api
```

The bootstrap token is no longer needed after the owner account exists.

## Connect an external API

In the authenticated console, open **Providers** and add an
`OPENAI_COMPATIBLE` provider:

- Base URL: the provider's official HTTPS API base URL (for example,
  `https://api.example.com/v1`).
- Authentication: Bearer, unless the provider explicitly documents a
  compatible unauthenticated endpoint.
- API key: enter it in the credential field in the console. The key is stored
  encrypted by the platform; do not put it in `.env`, source files, or URLs.
- Model: discover or add a model, then review its pricing, privacy, and
  capability metadata before enabling it.

The current remote adapter implements OpenAI-compatible chat completions,
embeddings, and model discovery. It is not a universal adapter for every
provider-specific API. A provider must implement the compatible protocol or
have a dedicated adapter before it can be used. Provider health/catalog
discovery is not proof that inference works. Run a small, controlled inference
test and independently confirm provider billing and data handling first.

## Daily operations

```bash
docker compose ps
docker compose logs --tail=200 api web
docker compose restart api web
docker compose down
```

`docker compose down` stops and removes containers but preserves the named
PostgreSQL volume. Do not use `docker compose down --volumes` unless you
intentionally want to delete all local database data.

To upgrade, back up PostgreSQL and the private `.env` first, fetch the
desired version, then run `docker compose up --build -d`. Review release
notes and migration compatibility before upgrading a valuable deployment.
The current project does not yet provide automatic schema rollback; restore
from a verified backup if an upgrade migration must be reversed.

## Troubleshooting

- **Docker daemon unavailable:** start Docker Engine/Desktop and rerun the
  setup script.
- **Port already in use:** stop the conflicting local service or change the
  published loopback port in `compose.yaml`; keep `WEB_ORIGIN` and
  `API_BASE_URL` consistent.
- **API unhealthy:** inspect `docker compose logs api db`. The API waits for
  PostgreSQL, applies migrations, and then starts.
- **Owner bootstrap unavailable:** confirm the bootstrap token is present in
  the API environment and setup has not already been completed.
- **Provider connection rejected:** confirm the HTTPS base URL, compatible
  endpoint path, key, model identifier, provider quota, and egress/DNS policy.
- **Credentials lost:** restore the original `.env` including the exact
  `SECRETS_MASTER_KEY`; generating a replacement key does not decrypt
  existing provider credentials.
