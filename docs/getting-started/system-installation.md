# System installation and command-line operations

Free Online AI Platform is installed as a self-hosted application, not as a dependency inside another Node.js project. The intended distribution is the npm package `free-online-ai-platform`, which exposes `free-ai`. **The npm package is not published yet; do not run or advertise the npm install commands until the first stable release is approved and the package is visible on npm.**

The old one-shot scripts that cloned the moving `main` branch (`scripts/install.sh` and `scripts/install.ps1`) have been removed. They were not suitable as verified release installers. The current Bash and PowerShell `docker-setup` scripts are source-evaluation setup tools; they do not download or authenticate a release archive.

## Requirements

- Node.js 22+ and npm for the future npm CLI.
- Docker Engine (Linux) or Docker Desktop (Windows/macOS), with Compose v2.
- Git.
- OpenSSL on Linux/macOS (used to generate local secrets).
- Windows 10/11: PowerShell 7+, WSL 2, and Docker Desktop Linux containers.

## Recommended installation after the first stable npm release

These commands are **not yet available**:

```bash
npm install --global free-online-ai-platform
free-ai doctor
free-ai install
```

The npm CLI will download the latest stable versioned GitHub Release, verify its SHA-256 checksum and release manifest, reject unsafe archive paths, and refuse to overwrite an existing installation. It will not install from a moving `main` branch.

## Current source-evaluation installation

Until the npm release is published, use this path only for local evaluation or development. It deliberately starts from a repository clone and is not a production release installer.

### Linux and macOS

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
bash scripts/docker-setup.sh
```

The setup script creates a private `.env` if one does not exist, generates random database credentials, a one-time owner bootstrap token and a 32-byte encryption key, assigns a per-user Compose project and loopback ports, starts PostgreSQL/API/web, and waits for health checks.

### Windows 10/11

Open PowerShell 7:

```powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
pwsh -NoProfile -File .\scripts\docker-setup.ps1
```

The setup script creates a private `.env`, applies a restrictive NTFS ACL, assigns a per-user Compose project and loopback ports, starts the local services, and waits for health checks.

## Environment and secrets

Generated values are stored in the installation's private `.env` file, not exported as machine-wide operating-system environment variables. This is intentional: database passwords, bootstrap tokens and the secret-encryption master key must not be exposed to unrelated processes or other OS accounts.

Keep the exact `SECRETS_MASTER_KEY` backed up in a secure password manager or secret store. Losing it makes stored provider credentials unreadable. Never commit or share `.env`.

## First owner account

Read the one-time bootstrap token from `.env` in the repository directory:

Linux/macOS:

```bash
grep '^BOOTSTRAP_TOKEN=' .env
```

Windows:

```powershell
Select-String '^BOOTSTRAP_TOKEN=' .env
```

Open the local console at the URL printed by `scripts/free-ai url` (PowerShell: `scripts/free-ai.ps1 url`). Complete the one-time owner setup, save the generated credentials, sign in, and change the temporary password. After successful owner creation, remove `BOOTSTRAP_TOKEN` from `.env` and recreate the API container.

## The `free-ai` system command

| Command | Action |
| --- | --- |
| `free-ai install` | Build/start the local Compose application |
| `free-ai start` | Start services |
| `free-ai stop` | Stop services; preserve database |
| `free-ai restart` | Restart API and web |
| `free-ai status` | Container and health status |
| `free-ai doctor` | Diagnose host prerequisites and service health |
| `free-ai logs` | Follow API and web logs |
| `free-ai backup` | Create and verify a PostgreSQL backup |
| `free-ai config` | Validate Compose configuration |
| `free-ai url` | Print this user's local console URL |
| `free-ai api-url` | Print this user's local API base URL |
| `free-ai version` | Print product version and Git revision |
| `free-ai uninstall` | Remove application files; preserve database volume |

The Windows PowerShell command accepts the same lifecycle commands. Uninstall preserves the PostgreSQL data volume; remove it separately only after an intentional data-deletion decision and verified backup.

## Production boundary

The current Compose setup is a local-evaluation deployment bound to loopback, not internet-facing production hosting. It does not provision the Linux Runtime worker. Before public deployment, complete TLS/reverse proxy, firewall/egress rules, external secret management, monitoring, backup scheduling and restore drills, supported-host certification, and the Runtime lifecycle. See [current release status](../STATUS.md).
