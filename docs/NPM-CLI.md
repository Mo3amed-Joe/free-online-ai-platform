# npm CLI distribution

**Package:** `free-online-ai-platform`  
**Executable:** `free-ai`  
**Current status:** source package implemented; npm publication and stable release are pending.

## What the package does

The npm package is a small Node.js 22+ bootstrap and management client. It does not bundle PostgreSQL, Docker, the API, or the web application. It downloads a versioned source archive from the project's published GitHub Releases, verifies its SHA-256 checksum, checks archive paths and required files, and then delegates service lifecycle operations to the installed platform.

The root workspace package remains private and is named `free-online-ai-platform-workspace`. The publishable package is isolated under `packages/cli` and owns the npm name `free-online-ai-platform`.

## Publication status and intended commands

The npm package has not been published and the project has no stable release. The npm registry name and ownership must be verified by the package owner before the first publication; web search results are not authoritative registry availability evidence. The commands below are therefore **future commands**, not currently executable installation instructions:

```bash
npm install --global free-online-ai-platform
free-ai doctor
free-ai install
```

One-shot help after publication:

```bash
npx free-online-ai-platform --help
```

Do not publish an npm install command in marketing material until the package name has been checked and the package is visible on the npm registry.

## Supported current CLI commands

- `install [--no-start]`: install from the latest published stable GitHub release. Refuses to install if no stable release and checksum asset exist.
- `start`, `stop`, `restart`, `status`, `doctor`, `logs`, `backup`, `config`, `url`, `api-url`, `version`, `uninstall`: delegate to the existing application CLI.
- `update`: supports Git-based installations only. Release-archive upgrades are blocked until a transactional update, migration, backup, and rollback path is implemented.

The CLI never replaces an existing installation. It does not create a provider account, generate a provider API key, or bypass a provider's authentication, subscription, quota, or usage limits.

## Release process

1. Update the root workspace version and `packages/cli` version to the same semantic version.
2. Review current release status, privacy policy, third-party notices, source archive contents, and dependency metadata.
3. Push a matching version tag such as `v0.1.0`.
4. The source-release workflow builds a deterministic source archive and SHA-256 checksum, then creates a **draft** GitHub Release.
5. Review the draft release and its assets manually. Publish it only when the release gates have been met.
6. A published non-prerelease release triggers the npm publishing workflow. The workflow checks the tag/package version and uses npm provenance.

The source archive checksum detects transfer corruption; it is not a publisher signature. npm Trusted Publishing provides npm provenance for the package publication, but the source archive still needs its own signed provenance and SBOM before a stable production release. A clean-host install and documented acceptance record are also required.

## First package claim (owner action)

After the repository rename and after the reviewed CLI source is merged, the package owner must create the npm package once. npm Trusted Publishing is configured on an existing package, so the first package version is a one-time manual bootstrap. Use a non-default dist-tag so users do not receive an unusable bootstrap CLI as `latest`.

From a clean clone of the renamed repository:

```bash
npm install --global npm@latest
npm login
npm whoami
cd packages/cli
npm version 0.0.0-bootstrap --no-git-tag-version
npm publish --access public --tag next
npm version 0.1.0 --no-git-tag-version
git checkout -- package.json
```

Proceed only if `npm whoami` prints `mr_joe_online`. The final `git checkout` restores the tracked CLI manifest; do not commit the temporary bootstrap version. The `next` dist-tag keeps the bootstrap version out of the default `latest` channel. If the exact package name is unavailable or npm reports an ownership/permission conflict, stop and ask the product owner to approve another name. Never use another owner's namespace.

After this one-time package creation, configure Trusted Publishing below. The first OIDC publish must then happen within npm's two-day configuration window. The first stable source release will publish version `0.1.0` through the GitHub workflow.

## npm trusted publisher configuration

**Intended npm owner account:** `mr_joe_online`. Verify locally with `npm whoami`; it must print this exact username before any first publication. Account creation alone does not establish package ownership or configure GitHub OIDC.

Before the first publish, claim/create the package on npm under `mr_joe_online`, enable account-level 2FA, then configure npm Trusted Publishing for:
- npm package: `free-online-ai-platform`
- GitHub owner/repository: `online-life/free-online-ai-platform`
- Workflow filename: `npm-publish.yml` (enter the filename only, not the `.github/workflows/` path)
- GitHub environment: `npm-publish`

npm's current Trusted Publishing flow requires npm CLI 11.5.1+ and Node.js 22.14+. The GitHub workflow uses GitHub-hosted runners, grants only `contents: read` and `id-token: write`, and targets the `npm-publish` deployment environment. npm automatically creates provenance for public packages published from public GitHub repositories using Trusted Publishing; no long-lived npm write token belongs in GitHub Secrets. The publishing workflow installs the latest npm CLI before publishing. A newly created Trusted Publisher configuration must complete its first successful publish within two days; configure it only when the first release is ready. Allow direct `npm publish` for this workflow and set the environment name to `npm-publish`.

If the package name is already owned by another publisher, do not rename or publish over it. Stop release preparation and obtain an available name approved by the product owner. The package name is a registry namespace, not a reservation made by the GitHub repository. No npm token or publishing credential is stored in this repository.

## Platform prerequisites

The installed application currently uses Docker Engine/Desktop and Docker Compose v2. Windows additionally requires PowerShell 7 and WSL 2/Linux containers. The npm CLI requires Node.js 22+, but the running Dockerized application does not depend on the npm CLI remaining installed.

See [current release status](STATUS.md), [system installation](getting-started/system-installation.md), and the [CLI package README](../packages/cli/README.md).
