# Free Online AI Platform CLI

The `free-ai` command-line bootstrap and management client for **Free Online AI Platform**.

- npm package: `free-online-ai-platform`
- executable: `free-ai`
- license: Apache-2.0
- Node.js: 22 or newer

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

The CLI provides a verified-release bootstrap path and delegates lifecycle commands to the installed platform. Installation requires Docker Engine/Desktop and Docker Compose v2, Git, and tar. Linux/macOS setup additionally requires OpenSSL; Windows requires PowerShell 7 and WSL 2/Linux containers. The bootstrap downloads only a published stable GitHub release, checks the SHA-256 asset, rejects unsafe archive paths, and refuses to install a moving `main` branch.

No stable release is currently published. Consequently, `free-ai install` fails safely until the release archive and checksum are available. Release-archive upgrades are deliberately disabled until a transactional migration/rollback flow is implemented and accepted.

Commands: `install`, `start`, `stop`, `restart`, `status`, `doctor`, `logs`, `backup`, `config`, `url`, `api-url`, `version`, `update`, `uninstall`, `help`, plus `chat <prompt> [--model auto|<provider>/<model>]`.

`chat` sends one prompt to a running platform through the free-only router. It reads `FREE_AI_API_URL` (default `http://127.0.0.1:3000`), `FREE_AI_PROJECT_ID` and `FREE_AI_PROJECT_TOKEN` (a project API token) from the environment, never from arguments, and refuses plain HTTP to non-loopback hosts.

## Security

- Provider keys remain in the platform's server-side encrypted configuration; this CLI does not request or store provider keys.
- The CLI never runs privileged commands automatically.
- Installation does not overwrite an existing installation.
- The archive checksum detects transfer corruption; it is not a cryptographic publisher signature. Signed release provenance and SBOM are still required before a stable production release.
- The CLI requires Node.js 22+. The running Dockerized platform does not depend on the CLI process remaining installed.

See the [main repository](https://github.com/online-life/free-online-ai-platform) for installation, configuration and release status.
