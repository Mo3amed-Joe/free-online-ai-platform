# Free Online AI Platform — Desktop

This is a native Electron desktop shell for the local Free Online AI Platform installation. It is not a remote hosted client: it starts and opens the user's local platform services.

## Prerequisites

- Node.js 22 or newer with npm (the first-run desktop bootstrap installs the published `free-online-ai-platform` CLI into an application-owned per-user npm prefix (`npm_config_prefix`; no system-wide global installation)).
- PostgreSQL 16+ installed as a native host service. The desktop app does not install or manage PostgreSQL.
- A published stable GitHub source release. The CLI refuses to install an untagged or unpublished source tree.
- Node.js 22+ with npm. The CLI provisions its pinned pnpm runtime inside the per-user application directory; no machine-wide package-manager installation is required.

The application runs the API and web console as native per-user Node.js processes. PostgreSQL is an independently installed host service configured through the private `.env` file. Service PIDs and logs are stored under the user's application data directory; no container daemon, image, volume or Compose project is created. The app discovers loopback URLs through `free-ai url` and `free-ai api-url`. Services remain running when the desktop window closes; use `free-ai stop` to stop them. Provider API keys are entered only in the authenticated local workspace.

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
