# Release, signing and update architecture

This page describes the release pipeline that exists in `.github/workflows/` and what is still missing before a trustworthy stable release. No release has been published yet.

## Pipeline today

```mermaid
flowchart LR
  T[Tag v*] --> S[source-release.yml]
  S --> A[Source archive + .sha256 + manifest.json]
  A --> D[Draft GitHub release]
  T --> W[desktop.yml]
  W --> I[Windows, macOS, Linux installers]
  I --> D
  D -->|maintainer publishes| P[npm-publish.yml]
  P --> N[npm: free-online-ai-platform CLI]
```

| Step | Workflow | What it does | Gate |
| --- | --- | --- | --- |
| Source archive | `source-release.yml` | Verifies the tag equals the workspace version, builds the archive, checks its SHA-256 and the manifest (package, repository, version, commit, checksum) | Fails on any mismatch; creates a **draft** release only |
| Desktop installers | `desktop.yml` | Builds NSIS, DMG/ZIP, AppImage/DEB/RPM; signing uses repository secrets when they exist | Attached to the draft release |
| npm CLI | `npm-publish.yml` | On a **published** release: re-verifies the release assets, checks the CLI version equals the tag, publishes with npm Trusted Publishing and provenance | Needs a human to publish the release first |

The CLI (`free-ai install`) downloads only a published stable release and verifies its checksum and manifest. It refuses to install from an unpinned branch.

## What is not done

| Gap | Consequence | What closes it |
| --- | --- | --- |
| No signing identities are configured | Installers are unsigned; Windows SmartScreen and macOS Gatekeeper will warn | Authenticode certificate and Apple Developer ID plus notarization, supplied as the secrets `desktop.yml` already reads |
| The archive checksum is not a publisher signature | It detects corruption, not tampering at the source | Signed build provenance (for example GitHub artifact attestations) and verification in the CLI |
| No SBOM | Consumers cannot audit dependencies from the release | Generate and attach an SBOM per release |
| No transactional upgrade | `free-ai update` works only for Git-based installs; archive installs are told to back up and wait | Versioned install directories, migration with a pre-upgrade backup, and a tested rollback |
| No auto-update in the desktop app | Users update manually | Only after signed installers and an update feed exist |
| No published container images | Compose builds from source | Image build, scan and signed publish |

## Rules for the first release

1. Do not publish until CI, CodeQL and dependency review pass on the tagged commit.
2. Do not describe an artifact as signed unless its signature verifies on the target OS.
3. Keep the README status table in step with whatever is actually shipped.
4. Verify every release artifact on a clean machine before announcing it.

See also: [Deployment](README.md), [Installation](../installation/README.md), [Security](../security/README.md).
