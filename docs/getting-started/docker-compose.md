# Quick installation with Docker Compose

This is the supported local evaluation path. It runs PostgreSQL, the API, and
the web console in containers. Published ports bind to loopback only, and the
database bootstrap creates an application role that is neither a superuser
nor BYPASSRLS.

This is not an internet-facing production deployment. It does not provision
TLS, a public reverse proxy, an external secret manager, high availability,
production monitoring, or scheduled backup automation. Do not expose these
ports directly to the public internet.

## Requirements

- Windows 10/11: Docker Desktop with WSL 2/Linux containers and PowerShell 7+.
- macOS: Docker Desktop with Compose v2 and OpenSSL.
- Linux: Docker Engine with Compose v2 and OpenSSL.
- At least 4 GB RAM available to Docker; 8 GB recommended for first build.
- Internet access to pull base images and install locked packages.

## Start on Windows

Open PowerShell 7:

\`\`\`powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
pwsh -NoProfile -File .\scripts\docker-setup.ps1
\`\`\`

The PowerShell installer creates .env only if absent, generates independent
random secrets, attempts to restrict the file to the current Windows account,
validates Compose, starts the services, and waits for health checks. It stops
if it cannot apply the restrictive ACL.

See the [Windows installation guide](windows-installation.md) for owner
bootstrap and daily operation details.

## Start on macOS or Linux

\`\`\`bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
bash scripts/docker-setup.sh
\`\`\`

The Bash setup script creates a private .env (mode 0600) with a per-user Compose project name, available loopback ports, fresh random database passwords, a one-time bootstrap token, and a 32-byte secret-encryption key. It does not print those values and never overwrites an existing .env.
Keep a secure backup of .env: losing SECRETS_MASTER_KEY makes stored provider
credentials unreadable.

## Verify health

\`\`\`bash
docker compose ps
API_URL="$(bash scripts/free-ai api-url)"
WEB_URL="$(bash scripts/free-ai url)"
curl --fail --silent --show-error "$API_URL/api/v1/health"
curl --fail --silent --show-error "$WEB_URL/health"
\`\`\`

Open the URL printed by `bash scripts/free-ai url`. Read the bootstrap token from .env using the
platform-appropriate command:

Windows PowerShell:

\`\`\`powershell
Select-String '^BOOTSTRAP_TOKEN=' .env
\`\`\`

macOS/Linux:

\`\`\`bash
grep '^BOOTSTRAP_TOKEN=' .env
\`\`\`

Complete the one-time owner setup. The platform generates a one-time username
and temporary password; save them securely, sign in, and immediately choose
your own password. Public self-registration is disabled.

After owner creation, remove the BOOTSTRAP_TOKEN line from .env and recreate
the API container:

\`\`\`powershell
docker compose up -d --force-recreate api
\`\`\`

On macOS/Linux, edit the file securely or run:

\`\`\`bash
umask 077
awk '!/^BOOTSTRAP_TOKEN=/' .env > .env.tmp
chmod 600 .env.tmp
mv .env.tmp .env
docker compose up -d --force-recreate api
\`\`\`

Keep the exact SECRETS_MASTER_KEY backed up securely. Replacing it makes
existing encrypted provider credentials unreadable.

## Connect an external API

In the authenticated console, open **Providers** and add an
OPENAI_COMPATIBLE provider:

- Base URL: the provider's official HTTPS API base URL.
- Authentication: Bearer, unless the provider explicitly documents a
  compatible unauthenticated endpoint.
- API key: enter it in the credential field in the console. The key is stored
  encrypted by the platform; do not put it in .env, source files, or URLs.
- Model: discover or add a model, then review pricing, privacy, and capability
  metadata before enabling it.

The current remote adapter implements OpenAI-compatible chat completions,
embeddings, and model discovery. It is not a universal adapter for every
provider-specific API. Provider health/catalog discovery is not proof that
inference works. Run a small controlled inference test and independently
confirm billing and data handling first.

## Daily operations

\`\`\`bash
docker compose ps
docker compose logs --tail=200 api web
docker compose restart api web
docker compose down
\`\`\`

docker compose down stops and removes containers but preserves the named
PostgreSQL volume. Do not use --volumes unless you intentionally want to
delete all local database data.

Before upgrades, back up PostgreSQL and the private .env file. Review release
notes and migration compatibility before upgrading a valuable installation.
Automatic schema rollback is not currently provided; restore from a verified
backup if an upgrade migration must be reversed.

## Runtime limitation

The separate restricted Runtime worker currently requires Linux, Bubblewrap,
and prlimit. The Docker Compose stack does not start a Runtime worker. Windows
and macOS users can run the API/web/database evaluation stack through Docker
Desktop, but native cross-platform Runtime parity is not currently supported
or certified.

## Troubleshooting

- Docker daemon unavailable: start Docker Desktop/Engine and retry.
- Port already in use: the installer searches for an available port in the per-user range. If all ports are occupied, edit `FREE_AI_API_PORT` and `FREE_AI_WEB_PORT` in `.env`, then restart Compose.
- API unhealthy: inspect docker compose logs api db. The API waits for
  PostgreSQL, applies migrations, then starts.
- Owner bootstrap unavailable: confirm the bootstrap token is present and
  setup has not already completed.
- Provider connection rejected: confirm HTTPS base URL, compatible endpoint
  path, key, model identifier, provider quota, DNS, and outbound network policy.
- Credentials lost: restore the original .env including the exact
  SECRETS_MASTER_KEY; a replacement key cannot decrypt existing values.
