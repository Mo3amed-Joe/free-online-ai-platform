# System installation and command-line operations

Free Online AI Platform is installed as a self-hosted system application, not as a dependency inside another Node.js project. The product display name is **Free Online AI Platform**; its dedicated npm CLI package is **free-online-ai-platform**, with the executable **free-ai**. The CLI package is included in this private pnpm monorepo but is not yet published. The root workspace remains private. **Do not run `npm install -g free-online-ai-platform` until the package is published and visible on npm.**

The API, web console, and PostgreSQL run as containers. The current setup is a local-evaluation deployment bound to loopback, not an internet-facing production installation. The isolated Runtime worker remains Linux-only and is not installed by the Compose setup.

## Requirements

- Docker Engine (Linux) or Docker Desktop (Windows/macOS), with Compose v2.
- Git.
- OpenSSL on Linux/macOS (used to generate secrets).
- Windows 10/11: PowerShell 7+, WSL 2, and Docker Desktop Linux containers.
- Internet access for source and container downloads.

## Linux and macOS — user installation

Run from any directory:

```bash
curl -fsSL https://raw.githubusercontent.com/online-life/free-online-ai-platform/main/scripts/install.sh | bash
```

The installer uses `~/.local/share/free-online-ai-platform` for the application and `~/.local/bin/free-ai` for the command. If the directory is not on PATH, add:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

To load that path in future terminals, add the export to `~/.bashrc`, `~/.zshrc`, or the shell profile used by the account.

## Linux — system-wide installation

For a shared installation under `/opt` and command under `/usr/local/bin`:

```bash
curl -fsSL https://raw.githubusercontent.com/online-life/free-online-ai-platform/main/scripts/install.sh | sudo bash -s -- --system
```

The install directory is `/opt/free-online-ai-platform`. Docker itself must already be installed and configured. The installer does not change Docker group membership or weaken host security policy.

## Windows 10/11 — user installation

Open PowerShell 7 and run:

```powershell
irm https://raw.githubusercontent.com/online-life/free-online-ai-platform/main/scripts/install.ps1 | iex
```

The default install directory is `%LOCALAPPDATA%\Programs\FreeOnlineAIPlatform`. The installer adds its private command directory to the current user's PATH. Open a new PowerShell window after installation to use `free-ai`.

## Pin a branch or tag

The repository has not yet published a stable release tag. The default installer therefore follows `main` and must be treated as a pre-release. For a reviewed branch or tag, pass an explicit ref:

```bash
curl -fsSL https://raw.githubusercontent.com/online-life/free-online-ai-platform/main/scripts/install.sh | bash -s -- --ref main
```

PowerShell:

```powershell
$script = (Invoke-WebRequest "https://raw.githubusercontent.com/online-life/free-online-ai-platform/main/scripts/install.ps1").Content
Invoke-Expression $script
```

For reproducible production deployments, wait for a signed, versioned release and pin its exact tag or artifact digest. Do not treat a moving branch as a production release.

## First run

The installer generates independent random database credentials, a one-time owner bootstrap token, and a 32-byte provider-secret encryption key in a private `.env`. It also assigns a unique Compose project name and loopback host ports for the current OS user, isolating that user's containers and database volume from other local accounts. It then validates Compose, builds the images, starts PostgreSQL/API/web, and waits for health checks.

Open the local console:

- Web console: run `free-ai url` to print this user's assigned URL.
- API health: run `free-ai api-url` and append `/api/v1/health`.

Read the one-time bootstrap token from `.env` in the installation directory:

Linux/macOS:

```bash
grep '^BOOTSTRAP_TOKEN=' ~/.local/share/free-online-ai-platform/.env
```

Windows:

```powershell
Select-String '^BOOTSTRAP_TOKEN=' "$env:LOCALAPPDATA\Programs\FreeOnlineAIPlatform\.env"
```

Complete owner setup, save the generated credentials, sign in, and change the temporary password. After bootstrap, remove `BOOTSTRAP_TOKEN` from `.env` and recreate the API container. Keep the exact `SECRETS_MASTER_KEY` in a secure password manager or secret store; losing it makes stored provider credentials unreadable.

## The `free-ai` system command

| Command | Action |
| --- | --- |
| `free-ai install` | First start / build the platform |
| `free-ai start` | Start the services |
| `free-ai stop` | Stop services; preserve database |
| `free-ai restart` | Restart API and web |
| `free-ai status` | Container and health status |
| `free-ai doctor` | Diagnose host prerequisites, configuration and service health |
| `free-ai logs` | Follow API and web logs |
| `free-ai logs api` | Follow one service |
| `free-ai update` | Pull selected Git ref and rebuild |
| `free-ai backup` | Create and verify a compressed PostgreSQL backup |
| `free-ai config` | Validate Compose configuration |
| `free-ai url` | Print this user's local console URL |
| `free-ai api-url` | Print this user's local API base URL |
| `free-ai version` | Print product version and Git revision |
| `free-ai --help` | Show command reference |
| `free-ai uninstall` | Stop services and remove application files; preserve database volume |

The Windows command accepts the same command set from PowerShell or CMD. Uninstall stops the containers and removes the application files while preserving the PostgreSQL data volume. To erase all platform data, separately remove the Compose volume only after creating any required backup.

## Manual source development

The end-user system installer is separate from developer setup. Developers who intend to change source code can clone the repository and use the workspace's pinned pnpm toolchain. This is not required for normal platform installation or operation.

## Production boundary

This installer provides repeatable local deployment and management commands. It does not certify public production hosting. Before internet exposure, a deployment owner must configure TLS/reverse proxy, firewall and egress rules, external secret management, monitoring, backup scheduling and restore drills, supported host certification, and an operational Runtime lifecycle. See [Current release status](../STATUS.md).
