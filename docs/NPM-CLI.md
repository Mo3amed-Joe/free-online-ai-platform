# npm CLI distribution

**Package:** `free-ai-mr-joe-platform`  
**Executable:** `free-ai`  
**Current status:** source package implemented; npm publication and stable release are pending.

## What the package does

The npm package is a small Node.js 22+ bootstrap and management client. It does not bundle PostgreSQL, Docker, the API, or the web application. It downloads a versioned source archive from the project's published GitHub Releases, verifies its SHA-256 checksum, checks archive paths and required files, and then delegates service lifecycle operations to the installed platform.

The root workspace package remains private and is named `free-ai-mr-joe-platform-workspace`. The publishable package is isolated under `packages/cli` and owns the npm name `free-ai-mr-joe-platform`.

## Publication status and intended commands

The npm package has not been published and the project has no stable release. The commands below are therefore **future commands**, not currently executable installation instructions:

```bash
npm install --global free-ai-mr-joe-platform
free-ai doctor
free-ai install
```

One-shot help after publication:

```bash
npx free-ai-mr-joe-platform --help
```

Do not publish an npm install command in marketing material until the package name has been checked and the package is visible on the npm registry.

## Supported current CLI commands

- `install [--no-start]`: install from the latest published stable GitHub release. Refuses to install if no stable release and checksum asset exist.
- `start`, `stop`, `restart`, `status`, `doctor`, `logs`, `backup`, `config`, `url`, `version`, `uninstall`: delegate to the existing application CLI.
- `update`: supports Git-based installations only. Release-archive upgrades are blocked until a transactional update, migration, backup, and rollback path is implemented.

The CLI never replaces an existing installation. It does not create a provider account, generate a provider API key, or bypass a provider's authentication, subscription, quota, or usage limits.

## Release process

1. Update the root workspace version and `packages/cli` version to the same semantic version.
2. Review current release status, privacy policy, third-party notices, source archive contents, and dependency metadata.
3. Push a matching version tag such as `v0.1.0`.
4. The source-release workflow builds a deterministic source archive and SHA-256 checksum, then creates a **draft** GitHub Release.
5. Review the draft release and its assets manually. Publish it only when the release gates have been met.
6. A published non-prerelease release triggers the npm publishing workflow. The workflow checks the tag/package version and uses npm provenance.

The source archive checksum detects transfer corruption; it is not a publisher signature. SBOM generation, signed artifact provenance, and a complete release acceptance process remain required before a stable production release.

## First npm publication and trusted publisher bootstrap

npm requires the package to exist before its Trusted Publisher relationship can be configured. The first publication is therefore a one-time owner action; subsequent releases can use GitHub Actions OIDC.

1. Check the exact name in the npm registry and confirm that it is registrable and controlled by the intended publisher. A 404 lookup is not a guarantee against npm's similar-name restrictions.
2. Sign in to the intended npm owner account and ensure account-level two-factor authentication is enabled.
3. From the repository root, publish the initial CLI package under the non-default `next` dist-tag:

   ```bash
   cd packages/cli
   npm publish --access public --tag next --ignore-scripts
   ```

   This initial bootstrap uses the package version in `packages/cli/package.json` (currently `0.1.0`). It makes the package name exist but does not set it as the default `latest` install channel.
4. In npmjs.com, open the newly created package's Settings → Trusted Publishing and add GitHub Actions with owner `online-life`, repository `free-ai-platform`, workflow filename `npm-publish.yml`, and environment `npm-publish`. Allow direct `npm publish`.
5. The first automated publish must occur within npm's trusted-publisher validation window. The next stable release must use a new version (for example, `0.1.1`) and matching root workspace/CLI versions. Do not re-publish version `0.1.0`.

The workflow installs npm 11.5.1 or later because npm's OIDC trusted publishing requires that CLI version and Node.js 22.14.0 or later. The GitHub Actions workflow uses Node.js 22 and disables package-manager caching for the publish job. npm automatically generates provenance when trusted publishing is used from this public GitHub repository. See the [official npm trusted publishing requirements](https://docs.npmjs.com/trusted-publishers/).

Configure npm Trusted Publishing for:
- npm package: `free-ai-mr-joe-platform`
- GitHub owner/repository: `online-life/free-ai-platform`
- Workflow file: `.github/workflows/npm-publish.yml`
- GitHub environment: `npm-publish`

If the package name is already owned by another publisher, do not rename or publish over it. Select and approve a distinct package name first. No npm token or publishing credential is stored in this repository.

## Platform prerequisites

The installed application currently uses Docker Engine/Desktop and Docker Compose v2. Windows additionally requires PowerShell 7 and WSL 2/Linux containers. The npm CLI requires Node.js 22+, but the running Dockerized application does not depend on the npm CLI remaining installed.

See [current release status](STATUS.md), [system installation](getting-started/system-installation.md), and the [CLI package README](../packages/cli/README.md).
