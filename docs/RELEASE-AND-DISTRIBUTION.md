# Repository, npm and desktop release runbook

Product identity: **Free Online AI Platform**  
npm package: `free-online-ai-platform`  
CLI: `free-ai`  
GitHub target: `online-life/free-online-ai-platform`  
License: Apache-2.0; Copyright 2026 Mr. Joe.

## 1. GitHub repository rename

The repository currently exists as `online-life/free-ai-platform`. The GitHub connector used for source changes does not expose repository-settings mutation, so the owner must complete the rename in GitHub:

1. Open the existing repository.
2. Open **Settings → General → Repository name**.
3. Change the repository name to `free-online-ai-platform` and save.
4. Confirm that `https://github.com/online-life/free-online-ai-platform` resolves to the renamed repository and that the old URL redirects.
5. Recheck clone URLs, Actions badges, release links, webhooks, connected apps and any external automation.

The PR source configuration is prepared for the target slug. Do not merge or release it until the repository rename is completed, because package metadata and install scripts intentionally reference the target canonical URL.

## 2. npm registry name and ownership

**Intended npm owner:** `mr_joe_online`. Confirm this locally with `npm whoami`; do not send credentials or tokens in chat. A repository name does not reserve an npm package name. Before first publication:

1. Sign in to the intended npm owner account.
2. Verify the exact unscoped name `free-online-ai-platform` in npm's registry/package settings.
3. If another owner controls it or npm rejects it as too similar/reserved, stop and obtain a different approved package name. Do not publish under another owner's identity.
4. Create/claim the package under the intended owner and enable account-level 2FA.
5. Confirm the package's `repository.url` points exactly to `https://github.com/online-life/free-online-ai-platform.git`.

A search-engine result or an npm 404 is not an authoritative availability or ownership check.

## 3. GitHub OIDC / npm Trusted Publishing

After the package exists, configure npm Trusted Publishing for this exact tuple:

| Setting | Required value |
| --- | --- |
| npm package | `free-online-ai-platform` |
| Provider | GitHub Actions |
| GitHub owner | `online-life` |
| Repository | `free-online-ai-platform` |
| Workflow filename | `npm-publish.yml` |
| GitHub environment | `npm-publish` |
| Allowed action | Direct `npm publish` (or a deliberately designed staged-publish workflow) |

The workflow uses GitHub-hosted runners, Node.js 22+, npm CLI 11.5.1+, `contents: read`, and `id-token: write`. It must not use an npm write token stored in GitHub Secrets. npm Trusted Publishing generates provenance for a public package published from a public GitHub repository.

Configure the `npm-publish` GitHub environment with required reviewer approval if the account's release policy requires it. Keep secrets out of this environment; OIDC is the publishing credential. A newly created npm trusted-publisher relationship must complete its first successful publish within two days. Configure it only when the first approved release is ready.

## 4. Version, tag and release archive lifecycle

The root workspace and publishable CLI package must have the same version:

- `package.json` — private workspace version.
- `packages/cli/package.json` — public npm package version.
- Git tag — `v<version>`, for example `v0.1.0`.

Release sequence:

1. Merge reviewed source to protected `main`.
2. Update both package versions to the same stable SemVer version.
3. Verify CI, CodeQL, dependency audit, package dry-run, installer syntax, Prisma and Compose checks on the exact commit.
4. Create and push the matching annotated tag.
5. The source-release workflow checks tag/version/package identity and builds:
   - `free-online-ai-platform-<version>.tar.gz`
   - `free-online-ai-platform-<version>.tar.gz.sha256`
   - `free-online-ai-platform-<version>.manifest.json`
6. The manifest records product, package, canonical repository, version, source commit, archive filename and SHA-256 digest.
7. The workflow validates the checksum and manifest, then creates a **draft** GitHub Release with all three assets.
8. Review the exact tagged source, archive contents, notices, privacy and release gates. Publish the GitHub Release only after approval.
9. Publishing a non-prerelease GitHub Release triggers `npm-publish.yml`. The workflow checks the release tag, root version, CLI version and npm package name, downloads the matching archive and checksum, verifies them, runs package dry-run, then publishes through OIDC.
10. Verify the npm package page, version, provenance statement and dist-tag after the workflow succeeds.

Never create a stable tag solely to test the pipeline. Use a prerelease workflow or a disposable package/repository for end-to-end release rehearsal.

## 5. Installer verification

The `free-ai` npm CLI is a bootstrap/management client, not the full application bundled into npm. It must:

- Resolve the latest published stable GitHub Release from the canonical repository.
- Reject draft/prerelease/non-SemVer releases.
- Require archive, checksum and manifest assets.
- Verify archive SHA-256 and manifest product/package/repository/version/commit identity.
- Reject unsafe archive paths, links and special files.
- Check the root workspace identity and release tag/version before moving files into place.
- Never overwrite an existing installation or silently use a moving `main` branch.
- Preserve legacy install locations during the rebrand; do not create a second installation automatically.

The current CLI intentionally blocks transactional archive upgrades until database migration, backup, rollback and recovery behavior is certified.

## 6. Desktop release matrix

**A first Electron desktop shell now exists under `apps/desktop`.** It can bootstrap the npm CLI (Node.js 22+ and npm required), then delegates local service lifecycle to the CLI and Docker Compose. It does not bundle Docker, a database engine, or a cross-platform native Runtime. Matrix packaging is available through `.github/workflows/desktop.yml`; artifacts are unsigned CI outputs, not production-certified installers.

| OS | Current status | Required before claiming support |
| --- | --- | --- |
| Windows 10/11 | Electron NSIS installer build target; unsigned CI artifact only | Code signing, clean-machine smoke checks, secure credential storage, lifecycle supervision, upgrade/rollback |
| macOS | Electron DMG/ZIP build target; unsigned CI artifact only | Developer ID signing/notarization, Keychain integration, clean-machine smoke checks, lifecycle supervision and Intel/Apple Silicon validation |
| Linux | Electron AppImage/DEB/RPM build targets; unsigned CI artifacts only | Secret Service integration, package signing, clean distro smoke checks, lifecycle supervision and rollback |

A web console opened in a browser or a Docker Compose stack is not a native desktop application. The current Runtime sandbox is Linux-only; desktop packaging on Windows/macOS does not make that Runtime native on those systems.

## 7. Branch and release permissions

Configure repository rules in GitHub Settings after the rename:

- Protect `main`; disallow force-push and branch deletion.
- Require successful CI, CodeQL and dependency-review checks before merge.
- Require pull requests for changes to release workflows and package metadata.
- Restrict creation/update/deletion of stable `v*.*.*` tags to release maintainers.
- Require an approved deployment environment for `npm-publish`.
- Keep workflow permissions least-privilege. Only source-release gets `contents: write`; only npm publication gets `id-token: write`.

These settings are repository/account administration and must be confirmed in GitHub. Source files alone cannot enforce them.

## 8. Current blockers

- GitHub repository rename is not performed by this source PR.
- npm package name availability and ownership are unverified.
- npm Trusted Publisher configuration and first OIDC publish require owner action.
- No stable release exists.
- Initial Electron desktop shell and Windows/macOS/Linux packaging targets are implemented in the open desktop PR; unsigned artifacts, owner signing credentials, clean-machine validation, auto-update/rollback and native Runtime parity remain outstanding.
- Native Windows/macOS Runtime support is not implemented.
- Clean-host install, live provider inference, backup/restore, and production deployment acceptance remain unverified.
- SBOM and signed source-artifact provenance are not yet part of the release assets.

See [current release status](STATUS.md) and [npm CLI distribution](NPM-CLI.md).
