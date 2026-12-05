# Installation

No stable release, npm package or signed installer is published yet. Install from the repository.

## Requirements

| Path | Needs |
| --- | --- |
| Terminal (Docker) | Node.js 22+, Git, Docker with Compose v2. Linux/macOS also need OpenSSL. Windows needs PowerShell 7 and WSL 2 with Linux containers |
| Desktop shell | Everything above plus the `free-ai` CLI available, and Node/npm to build the Electron app |
| From source (development) | Node.js 22+, pnpm 9.12, a reachable PostgreSQL |

## Terminal, from the repository

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
./scripts/free-ai start        # first run generates private secrets and starts services
./scripts/free-ai url          # prints the web console address
```

Windows: `./scripts/free-ai.ps1 start`.

The first start creates a private `.env` containing the bootstrap token and the secrets encryption key. **Back up `.env` together with PostgreSQL before upgrading**; stored provider keys cannot be decrypted without the key.

Other commands: `status`, `doctor`, `logs`, `stop`, `restart`, `backup`, `config`, `api-url`, `version`, `update`, `uninstall`, `help`. Run `./scripts/free-ai doctor` first if something fails.

## npm package

Not published. The package name `free-online-ai-platform` and command `free-ai` are reserved for the future release; do not run `npm install --global free-online-ai-platform` yet. See [`packages/cli/README.md`](../../packages/cli/README.md).

## Desktop shell

```bash
cd apps/desktop
npm install
npm run dist:win     # on Windows; dist:mac on macOS; dist:linux on Linux
```

Builds are unsigned and have not been published. The shell installs and starts the platform through the CLI and opens the web console. It does not contain a separate backend. See the [desktop diagram](../architecture/README.md#desktop).

## From source (development)

```bash
pnpm install --frozen-lockfile
export DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/free_ai   # placeholder
pnpm prisma:generate && pnpm prisma:migrate:deploy
pnpm api:build && pnpm web:build
```

Then run the API (`pnpm api:start`) and the web server (`pnpm web:start`) with the variables in [Configuration](../configuration/README.md). See [Development](../development/README.md).

## Verify

`./scripts/free-ai status` shows container state and API/web health. `GET /health` on the API returns the checks the Overview screen reads.
