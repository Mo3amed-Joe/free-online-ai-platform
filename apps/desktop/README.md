# Free Online AI Platform — Desktop

This is a native Electron desktop shell for the local Free Online AI Platform installation. It is not a remote hosted client: it starts and opens the user's local platform services.

## Prerequisites

- Node.js 22 or newer with npm. The first-run bootstrap installs the `free-online-ai-platform` CLI into an application-owned per-user npm prefix (`npm_config_prefix`; no system-wide installation).
- A PostgreSQL server you control. **Known gap:** the CLI no longer provisions a database (Docker was removed), so the desktop first-run flow cannot complete `free-ai install` on its own until a database-provisioning step is added to the shell. Until then, run `free-ai install --admin-database-url ...` once in a terminal, then use the desktop app to start and open the platform.
- The `free-online-ai-platform` package must be published to npm; it is not yet.

Platform state lives in the CLI's per-user data directory (see the root README). The app discovers its URLs through `free-ai url` and `free-ai api-url` and only opens loopback addresses.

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
