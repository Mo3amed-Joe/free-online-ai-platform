# Free Online AI Platform — Desktop

This is a native Electron desktop shell for the local Free Online AI Platform installation. It is not a remote hosted client: it starts and opens the user's local platform services.

## Prerequisites

- Node.js 22 or newer with npm (the first-run desktop bootstrap installs the published `free-online-ai-platform` CLI into an application-owned per-user npm prefix (`npm_config_prefix`; no system-wide global installation)).
- Docker Engine/Desktop with Docker Compose v2.
- A published stable GitHub source release. The CLI refuses to install an untagged or unpublished source tree.
- Windows: PowerShell 7. macOS/Linux: Bash, OpenSSL and tar.

The application stores platform state in the user's platform-specific install directory. New installs receive a per-user Docker Compose project name, separate PostgreSQL volume and dynamically allocated loopback ports, so different OS accounts do not share the same local database or collide on the default ports. The app discovers its assigned URLs through `free-ai url` and `free-ai api-url`. The installer persists those values in the user's private `.env` file; they are not written to machine-wide environment variables. Services remain running when the desktop window closes. Use `free-ai stop` to stop services. Provider API keys are entered only in the authenticated local workspace, not in the desktop bootstrap window.

## Development

```sh
npm install
npm start
```

## Build installers

Run on the target operating system (macOS universal builds require a macOS runner):

```sh
npm run dist:win
npm run dist:mac
npm run dist:linux
```

Outputs are written to `release/`. Build artifacts are unsigned by default. Before public stable distribution, configure Windows code signing, Apple Developer ID signing and notarization, and Linux artifact signing/checksums. Native desktop packaging does not make the platform Runtime sandbox native on Windows or macOS; see the root release status.

## Security boundary

The renderer has context isolation, sandboxing and Node integration disabled. Privileged operations are exposed through a narrow preload IPC API. The desktop shell does not read provider credentials or project files directly. It delegates platform lifecycle to the CLI and opens the loopback web console.
