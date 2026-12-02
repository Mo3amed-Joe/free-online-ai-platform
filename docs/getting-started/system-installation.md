# Native installation and command-line operations

The application runs as native per-user Node.js processes. The database is a separately managed PostgreSQL service. No container runtime is part of installation, development, or operation.

## Requirements

- Node.js 22+ and npm.
- PostgreSQL 16+ reachable through `DATABASE_URL`.
- pnpm 9.12.0 for source development; the CLI provisions its pinned package-manager runtime in its per-user application directory.
- Git for source checkout and OpenSSL for local secret generation where required.

The npm package `free-online-ai-platform` is not published yet. Do not advertise or run global npm installation until a versioned release is approved and published.

## Source evaluation

```bash
git clone https://github.com/online-life/free-online-ai-platform.git
cd free-online-ai-platform
corepack enable
corepack prepare pnpm@9.12.0 --activate
pnpm install --frozen-lockfile
pnpm prisma:validate
pnpm prisma:generate
pnpm prisma:migrate:deploy
pnpm api:build
pnpm web:build
pnpm runtime:build
```

Set `DATABASE_URL`, `BOOTSTRAP_TOKEN`, and `SECRETS_MASTER_KEY` through a secure environment or secret manager. Do not commit secrets or place them in shell history. Run the API and web processes under a dedicated unprivileged OS account using the host's native service manager. The API and Runtime must not run as root.

## Desktop

The Electron shell delegates lifecycle operations to the version-matched `free-ai` CLI. The npm CLI package is not published, and desktop installers are not yet certified for clean-machine installation. PostgreSQL installation, upgrades, backup and restore remain operator-managed.

## First owner account

Provide a one-time bootstrap token through the deployment environment, complete the first-owner setup through the local console, save the generated credentials securely, and remove the bootstrap token after successful initialization.

## Production boundary

Source build success does not certify internet-facing production deployment. TLS/reverse proxy, firewall and egress rules, external secret management, monitoring, backup scheduling, restore drills, OS service lifecycle, supported-host certification, and platform-specific Runtime sandbox acceptance remain independent release gates. See [current release status](../STATUS.md).
