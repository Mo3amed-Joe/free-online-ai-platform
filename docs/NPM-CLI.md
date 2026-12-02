# npm CLI distribution

**Package:** `free-online-ai-platform`  
**Executable:** `free-ai`  
**Current status:** source package implemented; npm package is not published; first stable release is pending.

## Package responsibility

The npm package is a Node.js 22+ bootstrap and management CLI. It does not bundle Docker, PostgreSQL, the API, web application or Runtime. It downloads the source archive from a versioned GitHub Release, validates the archive checksum, manifest identity and archive paths, then delegates service lifecycle to the installed application.

The root workspace is private (`free-online-ai-platform-workspace`). The publishable package is isolated under `packages/cli`.

## User-approved first-publication policy

The selected release path is **first stable release**. Do not create or publish a `0.0.0-bootstrap`, `next`, placeholder, prerelease or otherwise unverified npm package.

The intended first public npm version is **0.1.0**, and the package owner must be `mr_joe_online`. The owner must verify this locally with `npm whoami`; never send an npm password, OTP, access token or recovery code in chat.

The package name is a separate npm registry resource. A GitHub repository name does not reserve it. Before publication, the owner must verify the exact package name and confirm the signed-in account owns or can claim it. If another publisher owns it, stop and obtain a different name approved by the product owner.

## First stable release sequence

The initial package publication and GitHub release must be coordinated because npm Trusted Publishing is configured on an existing package:

1. Merge and validate the exact release candidate. Confirm the root workspace, CLI and desktop versions all equal `0.1.0`.
2. Create the annotated Git tag `v0.1.0` from the reviewed commit.
3. Let the source-release workflow build the source archive, SHA-256 file and manifest as a **draft** GitHub Release.
4. Let the desktop workflow attach Windows, macOS and Linux artifacts. Review the complete draft and verify archive/checksum/manifest and package contents.
5. After all release gates and the product owner's explicit release approval, the owner verifies `npm whoami` is `mr_joe_online`, verifies package-name ownership, enables account-level 2FA, and manually publishes the exact `packages/cli` version `0.1.0` from that reviewed tag. This is the first stable publication, not a bootstrap package.
6. Verify the npm package page, version, tarball integrity, README, repository URL, executable and install behavior.
7. Configure npm Trusted Publishing for the exact repository/workflow/environment tuple below, then publish the already-reviewed GitHub Release. The release workflow must recognize an already-published identical `0.1.0` tarball and verify it rather than attempting to publish the same version twice. A mismatching existing version must fail closed.
8. Subsequent new versions are published by GitHub Actions using OIDC and npm provenance. No long-lived npm write token is stored in GitHub Secrets.

**Provenance limitation:** the first stable `0.1.0` package is the one-time owner-authenticated bootstrap publication, so it will not receive npm Trusted Publishing provenance from that publication. The exact source tag, package tarball integrity, GitHub release assets and owner approval must be independently verified. Every subsequent OIDC-published version receives npm provenance. Do not claim that `0.1.0` has an npm OIDC provenance attestation.

Do not manually publish until the stable release gates are satisfied. Do not create a stable tag merely to test the workflow.

## Trusted Publisher configuration

Configure this exact tuple on the existing npm package:

| Setting | Value |
| --- | --- |
| npm owner | `mr_joe_online` |
| Package | `free-online-ai-platform` |
| Provider | GitHub Actions |
| GitHub owner | `online-life` |
| Repository | `free-online-ai-platform` |
| Workflow filename | `npm-publish.yml` |
| GitHub environment | `npm-publish` |

The workflow uses GitHub-hosted runners, Node.js 22+, npm CLI 11.5.1+ and only `contents: read` plus `id-token: write`. Configure the GitHub `npm-publish` environment with required reviewer approval. Configure the npm trusted publisher only when the first OIDC release is ready; npm's first successful trusted publish must occur within the configuration window. Never store a long-lived npm write token in GitHub Actions secrets.

## Future installation commands

These commands are **not available yet**. Do not run or advertise them until the package is visible on npm and the release is approved:

```bash
npm install --global free-online-ai-platform
free-ai doctor
free-ai install
```

One-shot CLI help:

```bash
npx free-online-ai-platform --help
```

## CLI commands

- `install [--no-start]`: download and install the latest stable GitHub Release; refuse if no verified stable release exists.
- `start`, `stop`, `restart`, `status`, `doctor`, `logs`, `backup`, `config`, `url`, `api-url`, `version`, `uninstall`: manage the installed application.
- `update`: Git-based installations only. Release-archive upgrades remain blocked until transactional migrations, backup, rollback and recovery are implemented and verified.

The CLI must not overwrite an existing installation, silently install from a moving branch, create provider accounts, generate provider keys, or bypass provider authentication, subscription, quota, regional eligibility or terms.

## Integrity and security

- Validate the GitHub Release tag and SemVer.
- Require the matching archive, checksum and manifest.
- Verify SHA-256 and manifest product/package/repository/version/commit identity.
- Reject absolute paths, traversal paths, links and special archive entries.
- Verify required source files and package identities before installation.
- Preserve the existing database volume and encryption master key during lifecycle operations.
- Treat SHA-256 as corruption detection, not publisher signature. Stable distribution also requires SBOM and signed source provenance.

## Platform prerequisites

- Node.js 22+ for the CLI.
- Docker Engine/Desktop and Docker Compose v2 for the application.
- Windows: PowerShell 7 and WSL 2/Linux containers.
- Linux/macOS: Bash, Git, OpenSSL and tar.

See [current release status](STATUS.md), [release runbook](RELEASE-AND-DISTRIBUTION.md), [system installation](getting-started/system-installation.md), and [CLI package README](../packages/cli/README.md).
