# Installation and first run

The recommended first-run path uses Docker Compose. It runs PostgreSQL, the API,
and the web console with loopback-only published ports. This is a local
evaluation deployment, not an internet-facing production recipe.

## Supported local installation paths

### Windows 10/11

Requirements: Docker Desktop using WSL 2 and Linux containers, PowerShell 7+,
virtualization enabled, and at least 4 GB RAM for Docker (8 GB recommended).

\`\`\`powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
pwsh -NoProfile -File .\scripts\docker-setup.ps1
\`\`\`

See the [Windows-specific guide](windows-installation.md). The script creates
random secrets, restricts the generated .env file to the current Windows
account, validates Compose, starts the stack, and waits for health checks.

### macOS

Requirements: Docker Desktop with Compose v2, OpenSSL, and at least 4 GB RAM
available to Docker (8 GB recommended).

\`\`\`bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
bash scripts/docker-setup.sh
\`\`\`

### Linux

Requirements: Docker Engine, Docker Compose v2, OpenSSL, and at least 4 GB RAM
available to Docker (8 GB recommended).

\`\`\`bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
bash scripts/docker-setup.sh
\`\`\`

## First owner account

The setup script creates a private .env file with a per-user Compose project name, non-conflicting loopback ports, and independent random database
passwords, a one-time owner bootstrap token, and a 32-byte base64 encryption
master key. It does not overwrite an existing .env.

Wait for the services to become healthy:

\`\`\`bash
docker compose ps
API_URL="$(bash scripts/free-ai api-url)"
WEB_URL="$(bash scripts/free-ai url)"
curl --fail --silent --show-error "$API_URL/api/v1/health"
curl --fail --silent --show-error "$WEB_URL/health"
\`\`\`

On Windows PowerShell, read the token with:

\`\`\`powershell
Select-String '^BOOTSTRAP_TOKEN=' .env
\`\`\`

On macOS/Linux, read it with:

\`\`\`bash
grep '^BOOTSTRAP_TOKEN=' .env
\`\`\`

Keep the token private. Open the URL printed by `bash scripts/free-ai url` and complete the one-time
owner setup. The server generates a random username and temporary password;
save them securely, sign in, and immediately set your own password. Public
self-registration is disabled.

After successful owner creation, remove the BOOTSTRAP_TOKEN line from .env
and recreate the API container:

Windows PowerShell:

\`\`\`powershell
# Edit .env with a secure text editor, remove only the BOOTSTRAP_TOKEN line,
# save the file, then run:
docker compose up -d --force-recreate api
\`\`\`

macOS/Linux:

\`\`\`bash
umask 077
awk '!/^BOOTSTRAP_TOKEN=/' .env > .env.tmp
chmod 600 .env.tmp
mv .env.tmp .env
docker compose up -d --force-recreate api
\`\`\`

Keep the exact SECRETS_MASTER_KEY value backed up in a secure password manager
or secret store. Losing or replacing it makes previously stored provider
credentials unreadable. Never commit .env.

## Configure an external provider

The current remote connector supports OpenAI-compatible HTTPS APIs. In the
authenticated console:

1. Open **Providers** and add an OPENAI_COMPATIBLE provider.
2. Enter the provider's official HTTPS base URL, usually ending in /v1,
   authentication method, and API key.
3. Save and run **Test connection** to validate authentication and discover
   model identifiers.
4. Review the provider's official pricing and privacy documentation. Mark a
   model VERIFIED_FREE only when its free-tier terms have been verified.
   Unknown pricing must remain UNKNOWN.
5. Configure capabilities, context/output limits, privacy approval, and the
   official documentation URL. Enable only after policy checks pass.
6. Create a project and run a small, non-sensitive test request.

Provider keys are encrypted at rest using SECRETS_MASTER_KEY and are not
returned in provider-list responses. The adapter supports compatible chat
completions, embeddings, and model discovery. It does not currently support
streaming, image/audio inference, or every provider-specific API dialect.

A real inference request may consume quota or incur charges. A successful
connection test or model discovery is not proof that inference works or that
the model is free. Review provider terms before sending sensitive data.

### Use local models with Ollama or LM Studio

The provider presets also include Ollama and LM Studio on the host machine.
The API container reaches them through host.docker.internal:

- Ollama: http://host.docker.internal:11434/v1
- LM Studio: http://host.docker.internal:1234/v1

The local server must listen on an interface reachable from Docker, not only
127.0.0.1. For Ollama, set OLLAMA_HOST=0.0.0.0:11434 before starting it.
For LM Studio, enable the local server and allow access from the Docker host
network. Restrict the host firewall to the Docker Desktop/bridge network; do
not expose these ports to the public internet or an untrusted LAN. On Linux,
Compose maps host.docker.internal to the Docker host gateway.

These local endpoints are classified SELF_HOSTED and do not require a cloud
API key. See the provider operations guide for the security boundary.

## Daily operations

\`\`\`bash
docker compose ps
docker compose logs --tail=200 api web
docker compose restart api web
docker compose down
\`\`\`

The down command preserves the PostgreSQL volume. Do not use --volumes unless
you intentionally want to delete the local database.

Before upgrades, back up PostgreSQL and the private .env file. Review release
notes and migration compatibility before upgrading a valuable installation.
Automatic schema rollback is not currently provided; restore from a verified
backup if an upgrade migration must be reversed.

## Manual source installation

The manual source path is intended for developers, not the recommended
cross-platform end-user installer. It requires Node.js 22+, pnpm 9.12.0,
PostgreSQL 16+ (not all versions certified), and a Bash-compatible shell.
The separate sandboxed Runtime process requires Linux, Bubblewrap, and
prlimit, and refuses to run as root.

Follow the manual environment, database-role, migration, and service-start
instructions in the [developer guide](../DEVELOPMENT.md). The Docker Compose
path is the only documented end-user setup path in this pre-release.

## Current platform boundary

Docker Desktop/Engine can run the API, web console, and PostgreSQL stack on
Windows, macOS, and Linux. The restricted Runtime worker is Linux-only in the
current implementation and is not started by Compose. Native Windows/macOS
Runtime support, a full agent/workflow execution path, and public production
deployment are not certified.

## Troubleshooting

- Docker daemon unavailable: start Docker Desktop/Engine and retry.
- Port conflict: stop the conflicting service or change the loopback ports in
  compose.yaml; keep WEB_ORIGIN and API_BASE_URL consistent.
- API unhealthy: inspect docker compose logs api db; the API waits for
  PostgreSQL, applies migrations, then starts.
- Bootstrap unavailable: confirm the token is present and setup has not
  already been completed.
- Provider test fails: verify HTTPS base URL, compatible API path, key, model
  identifier, provider quota, DNS, and outbound network policy.
- Provider key decryption fails: restore the original SECRETS_MASTER_KEY.
  A newly generated key cannot decrypt existing values.
