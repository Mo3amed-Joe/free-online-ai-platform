# Installation

No stable release, npm package or signed desktop installer is published yet. The current supported end-user installation is the repository's Docker Compose setup on one host.

![Installation paths](../images/installation-paths.svg)

For the complete walkthrough, see the [cross-platform user guide](../USER-GUIDE.md).

## Supported installation paths

| Operating system | Recommended path | Command |
| --- | --- | --- |
| Linux | Docker Engine + Compose v2, Git, OpenSSL, curl | `./scripts/free-ai install` |
| macOS | Docker Desktop + Git, terminal | `./scripts/free-ai install` |
| Windows 10/11 | PowerShell 7 + Docker Desktop Linux containers + WSL 2 | `.\scripts\free-ai.ps1 install` |
| Windows through WSL 2 | Docker Desktop WSL integration or Docker Engine inside WSL | `./scripts/free-ai install` |
| Developer workstation | Node.js 22+, pnpm 9.12, PostgreSQL 16 | [Development](../development/README.md) |

The Compose deployment contains PostgreSQL 16, the API and the web console. Published service ports bind to loopback by default. This is a single-host pre-release deployment path, not a certified multi-node production topology.

## Linux and macOS

Prerequisites: Git, Docker with Compose v2, OpenSSL and curl. On macOS, start Docker Desktop first.

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
chmod +x scripts/free-ai
./scripts/free-ai doctor
./scripts/free-ai install
./scripts/free-ai url
```

## Windows PowerShell 7

Prerequisites: Windows 10/11, WSL 2 enabled, Docker Desktop configured for Linux containers, Docker Desktop WSL integration, PowerShell 7 and Git.

```powershell
git clone https://github.com/online-life/free-online-ai-platform.git
Set-Location free-online-ai-platform
.\scripts\free-ai.ps1 doctor
.\scripts\free-ai.ps1 install
.\scripts\free-ai.ps1 url
```

If PowerShell blocks local scripts, use a process-scoped policy change only:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\free-ai.ps1 install
```

Do not change the machine-wide execution policy for this installation. The services run as Linux containers; this is not a native Windows service or a desktop installer.

## Windows through WSL 2

Enable WSL 2 and Docker Desktop integration for the chosen Linux distribution. Clone the repository inside the WSL Linux filesystem (for example `~/src/free-online-ai-platform`) and use the Linux commands above. This avoids slower file access through mounted Windows drives.

## First launch and credentials

The installer creates a private `.env` containing random database passwords, a one-time `BOOTSTRAP_TOKEN` and the `SECRETS_MASTER_KEY`. It then validates Compose, builds and starts the services, and waits for API and web health checks.

Retrieve the one-time owner token on the host only:
- Linux/macOS/WSL: `grep '^BOOTSTRAP_TOKEN=' .env`
- Windows PowerShell: `Select-String '^BOOTSTRAP_TOKEN=' .env`

Complete owner setup in the browser and store the generated one-time password securely. After bootstrap, remove `BOOTSTRAP_TOKEN` from `.env` and recreate the API container. Keep the exact `SECRETS_MASTER_KEY` backed up with the database; losing it makes stored provider credentials unreadable.

Never paste provider keys, bootstrap tokens, passwords or the master key into GitHub issues, screenshots or chat.

## Terminal commands

Run commands from the repository directory.

| Action | Linux / macOS / WSL | Windows PowerShell |
| --- | --- | --- |
| Diagnose | `./scripts/free-ai doctor` | `.\scripts\free-ai.ps1 doctor` |
| Start | `./scripts/free-ai start` | `.\scripts\free-ai.ps1 start` |
| Stop safely | `./scripts/free-ai stop` | `.\scripts\free-ai.ps1 stop` |
| Restart API and web | `./scripts/free-ai restart` | `.\scripts\free-ai.ps1 restart` |
| Status | `./scripts/free-ai status` | `.\scripts\free-ai.ps1 status` |
| Logs | `./scripts/free-ai logs` | `.\scripts\free-ai.ps1 logs` |
| Validate Compose | `./scripts/free-ai config` | `.\scripts\free-ai config` |
| Backup | `./scripts/free-ai backup` | `.\scripts\free-ai backup` |
| Console URL | `./scripts/free-ai url` | `.\scripts\free-ai url` |

`stop` preserves the PostgreSQL volume. Do not use `docker compose down -v` unless you intentionally want to delete database data. Back up PostgreSQL and the exact `.env` encryption key before upgrades.

## npm package

Not published. Do not run `npm install --global free-online-ai-platform` yet. The package name is reserved for a future release.

## Desktop shell

The Electron shell exists as a development foundation. Windows, macOS and Linux package targets are configured, but installers are unsigned, unpublished and have not been verified on clean machines. Do not present them as available end-user downloads.

## From source (development)

```bash
pnpm install --frozen-lockfile
pnpm prisma:generate
pnpm prisma:migrate:deploy
pnpm api:build
pnpm web:build
pnpm typecheck
pnpm web:typecheck
pnpm test
```

Set `DATABASE_URL` and the required secrets as described in [Configuration](../configuration/README.md). Use a disposable PostgreSQL database for acceptance testing.

## Verify and troubleshoot

- `./scripts/free-ai status` shows container state and API/web health.
- `./scripts/free-ai doctor` diagnoses prerequisites and service health.
- API health: `http://127.0.0.1:<API_PORT>/api/v1/health`.
- Web health: `http://127.0.0.1:<WEB_PORT>/health`.

See [Troubleshooting](../troubleshooting/README.md) for common errors.
