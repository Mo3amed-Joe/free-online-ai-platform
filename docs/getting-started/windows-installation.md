# Windows installation

The supported Windows evaluation path uses Docker Desktop with Linux containers.
The application services run in containers; this does not mean the separate
Linux Bubblewrap Runtime is a native Windows process.

## Requirements

- Windows 10/11 x64 with virtualization enabled.
- Docker Desktop using the WSL 2 backend and Linux containers.
- PowerShell 7 or newer (pwsh).
- At least 4 GB RAM available to Docker; 8 GB is recommended for the first build.
- Internet access to download container images and locked packages.

Install and start Docker Desktop before continuing. Confirm that its engine is
running and that docker compose version succeeds.

## Install and start

Open PowerShell 7:

\`\`\`powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
pwsh -NoProfile -File .\scripts\docker-setup.ps1
\`\`\`

The installer creates .env only when it does not already exist. It generates
independent cryptographically random database passwords, a one-time bootstrap
token, and a 32-byte secret-encryption key. It attempts to restrict .env to
the current Windows account using an explicit NTFS ACL. If ACL restriction
fails, setup stops rather than continuing with an exposed secrets file.

The script assigns a per-user Compose project name and available loopback ports for new installations, preserving the original project and ports for existing installations. It validates Compose configuration, builds and starts the containers, and waits for API and web health checks. It does not overwrite an existing .env.

## Create the owner account

Read the one-time bootstrap token in the repository directory:

\`\`\`powershell
Select-String '^BOOTSTRAP_TOKEN=' .env
\`\`\`

Keep the token private. Open the web console at:

Run `.\scripts\free-ai.ps1 url` to print the local web-console URL.

Complete the one-time owner setup. Save the generated username and temporary
password in a password manager, sign in, and immediately change the password.

After successful bootstrap, remove the BOOTSTRAP_TOKEN line from .env
using a secure text editor, then recreate the API container:

\`\`\`powershell
docker compose up -d --force-recreate api
\`\`\`

Keep the exact SECRETS_MASTER_KEY value backed up separately in a secure
password manager or secret store. Replacing it makes existing encrypted
provider credentials unreadable. Never commit .env or share it in support
requests.

## Configure providers

In the authenticated console, open **Providers** and add an
OPENAI_COMPATIBLE endpoint. Use the provider's official HTTPS base URL, add
the API key in the credential field, test the connection, and inspect each
model's pricing, privacy terms, and capabilities before enabling it.

The current adapter supports compatible chat completions, embeddings, and
model discovery. It is not a native integration for every provider, and
successful discovery does not prove that inference works. Run a small
controlled inference request and verify the provider's billing and data
handling independently.

## Daily commands

\`\`\`powershell
docker compose ps
docker compose logs -f api web
docker compose restart api web
docker compose down
\`\`\`

docker compose down preserves the PostgreSQL volume. Do not add --volumes
unless you intentionally want to delete the local database.

## Known platform boundary

The API, web console, and PostgreSQL evaluation stack are containerized and
can be run through Docker Desktop on Windows. The separate Runtime process
currently requires Linux, Bubblewrap, and prlimit; the Windows installer
does not install or start that worker. Full cross-platform Runtime parity,
native Windows execution, and production deployment certification are not
claimed by this guide.
