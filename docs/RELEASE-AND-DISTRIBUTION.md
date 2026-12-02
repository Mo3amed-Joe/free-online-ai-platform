# Repository, npm and desktop release runbook

Product: **Free Online AI Platform**  
npm package: `free-online-ai-platform`  
CLI: `free-ai`  
Repository: `online-life/free-online-ai-platform`  
License: Apache-2.0; Copyright 2026 Mr. Joe.

## Current repository state

- Canonical repository rename is complete.
- PR #45 (per-user runtime isolation and Electron desktop packaging) was squash-merged as `366d7290a69511bf755fdd5193b39180b0281ed2`.
- PR-head CI, CodeQL, dependency audit and all three desktop packaging jobs passed.
- The desktop artifacts are unsigned build outputs; they have not passed clean-machine installation, signing, notarization, update or rollback acceptance.
- The npm package is not published and no stable GitHub release exists.

## npm registry ownership

The approved intended npm owner is `mr_joe_online`. The package owner must run `npm whoami` locally and verify the exact unscoped name `free-online-ai-platform` in npm. A GitHub repository name does not reserve the npm name. Stop if another publisher owns it or npm rejects the name. Never use another owner's namespace.

The user selected the **first stable release** route. Do not publish a bootstrap, placeholder or prerelease package.

## First stable npm publication

Because Trusted Publishing is configured on an existing npm package, first publication is a coordinated owner action:

1. Review the exact release commit and pass all applicable release gates.
2. Set root workspace, CLI and desktop versions to the same stable version.
3. Create the matching annotated tag (first planned version: `v0.1.0`).
4. Let `.github/workflows/source-release.yml` create the draft source release with archive, SHA-256 and manifest.
5. Let `.github/workflows/desktop.yml` attach the platform packaging outputs.
6. Verify all assets, source archive contents, checksum, manifest, package README, LICENSE and NOTICE. Confirm clean-host installation and first-owner bootstrap.
7. After explicit release approval, the owner verifies `npm whoami`, enables account-level 2FA and manually publishes the exact CLI package `0.1.0` from the reviewed tag. This is the first stable package version.
8. Verify the npm tarball integrity, package metadata and executable on clean hosts.
9. Configure npm Trusted Publishing for the existing package and exact workflow tuple below. Then publish the reviewed GitHub Release.
10. The release-triggered npm workflow must verify the existing `0.1.0` tarball matches the reviewed package exactly and skip duplicate publication. A mismatch must fail closed. Future new versions publish through OIDC with npm provenance.

The initial owner-authenticated `0.1.0` publication does not receive npm Trusted Publishing provenance. Record that limitation in the release notes and do not imply otherwise. Subsequent OIDC publications receive npm provenance.

Do not publish the npm package or GitHub Release until the product owner explicitly approves the exact stable candidate.

## npm Trusted Publishing

| Setting | Required value |
| --- | --- |
| npm owner | `mr_joe_online` |
| Package | `free-online-ai-platform` |
| Provider | GitHub Actions |
| GitHub owner | `online-life` |
| Repository | `free-online-ai-platform` |
| Workflow filename | `npm-publish.yml` |
| GitHub environment | `npm-publish` |

Use GitHub-hosted runners, Node.js 22+, npm CLI 11.5.1+, `contents: read`, and `id-token: write`. Configure an environment reviewer approval. Do not store a long-lived npm write token in GitHub Secrets. Configure the trusted publisher only when ready to complete the first OIDC publication within npm's setup window.

## Release artifact lifecycle

The root workspace, `packages/cli` and `apps/desktop` versions must match the Git tag. The source-release workflow builds:

- `free-online-ai-platform-<version>.tar.gz`
- `free-online-ai-platform-<version>.tar.gz.sha256`
- `free-online-ai-platform-<version>.manifest.json`

The manifest binds product, package, repository, version, commit, archive filename and SHA-256 digest. The workflow validates these and creates a draft GitHub Release. The desktop workflow attaches Windows, macOS and Linux artifacts. Review the draft before publishing.

SHA-256 detects transfer corruption; it is not a publisher signature. Add an SBOM and signed source provenance before claiming a fully verified stable supply chain.

## Desktop matrix

| OS | Build target | Current state | Required before public stable distribution |
| --- | --- | --- | --- |
| Windows x64 | Electron NSIS | CI build passed; unsigned | Authenticode signing, clean-machine install/uninstall, secure credential storage, update/rollback |
| macOS universal | Electron DMG/ZIP | CI build passed; unsigned | Developer ID signing/notarization, Keychain integration, clean-machine validation, Intel/Apple Silicon checks |
| Linux x64 | Electron AppImage/DEB/RPM | CI build passed; unsigned | Package signing, Secret Service integration, distro smoke checks, update/rollback |

The desktop app bootstraps the npm CLI and manages a local Docker Compose installation. It does not bundle Docker, PostgreSQL or a cross-platform native execution Runtime. The sandboxed execution Runtime remains Linux-only.

## Branch and release controls

Configure and verify repository rules in GitHub Settings:

- Protect `main`; disallow force-push and branch deletion.
- Require CI, CodeQL and dependency-review checks before merge.
- Require pull requests and review for package metadata and release workflows.
- Restrict creation/update/deletion of stable `v*.*.*` tags.
- Require approval for the `npm-publish` environment.
- Keep workflow permissions least-privilege.

Source files do not prove these repository settings are active.

## Current blockers

- npm package ownership and availability have not been verified by the owner.
- First stable npm publication and npm Trusted Publisher setup remain owner actions.
- No stable release exists.
- Desktop signing/notarization, clean-host lifecycle, secure OS credential storage and updater/rollback remain incomplete.
- Live provider inference, quota reconciliation, complete agent orchestration, Runtime worker provisioning, backup/restore drills and production deployment controls remain incomplete.
- SBOM and signed source provenance are not yet attached to a stable release.

See [current release status](STATUS.md) and [npm CLI distribution](NPM-CLI.md).
