# Free Online AI Platform CLI

The `free-ai` command-line bootstrap and management client for **Free Online AI Platform**.

- npm package: `free-online-ai-platform`
- executable: `free-ai`
- license: Apache-2.0
- Node.js: 22 or newer (npm included; pinned pnpm is provisioned privately)

## Publication status

This package is prepared in the source repository but is **not published to npm yet**. The platform has no stable release at this time. Do not advertise `npm install -g free-online-ai-platform` as an available installation until the package is published and a versioned stable platform release exists.

## Intended installation

After npm publication:

```bash
npm install --global free-online-ai-platform
free-ai doctor
free-ai install
```

One-shot help:

```bash
npx free-online-ai-platform --help
```

## Current CLI behavior

The CLI downloads only a published stable GitHub release, verifies its SHA-256 checksum and release manifest, installs the pinned workspace dependencies, generates the Prisma client and builds the native API, web and Runtime services. It starts and supervises the API and web console as native per-user Node.js processes. PostgreSQL 16+ must already be available as a host service and is configured through the private `.env` file. The deployment is entirely native to the host operating system.

No stable release is currently published. Consequently, `free-ai install` fails safely until the versioned release archive and checksum are available. Transactional release upgrades remain disabled until migration and rollback support is certified.

Commands: `install`, `start`, `stop`, `restart`, `status`, `doctor`, `logs`, `backup`, `config`, `url`, `api-url`, `version`, `update`, `uninstall`, `help`.

## Security

- Provider keys remain in the platform's server-side encrypted configuration; this CLI does not request or store provider keys.
- The CLI never runs privileged commands automatically.
- Installation does not overwrite an existing installation.
- The archive checksum detects transfer corruption; it is not a cryptographic publisher signature. Signed release provenance and SBOM are still required before a stable production release.
- The CLI requires Node.js 22+ and pnpm 9.12.0. PostgreSQL is an independently managed host service.

See the [main repository](https://github.com/online-life/free-online-ai-platform), [installation guide](https://github.com/online-life/free-online-ai-platform/blob/main/docs/getting-started/system-installation.md), and [current release status](https://github.com/online-life/free-online-ai-platform/blob/main/docs/STATUS.md).
