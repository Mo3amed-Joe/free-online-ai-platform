# Free AI Mr. Joe Platform Runtime

The Runtime is a separately installed, unprivileged Linux worker. It enrolls with the API, sends heartbeats, polls for authorized jobs, reports progress/results, observes cancellation, and executes only registered job handlers.

## Implemented job handlers

- `RUNTIME_HEALTH_CHECK`: returns basic local runtime health and host metadata.
- `WORKSPACE_LIST`, `WORKSPACE_READ`, `WORKSPACE_WRITE`, and `WORKSPACE_DELETE`: available only when a local workspace-binding file is configured with `FREEAI_WORKSPACE_BINDINGS_FILE`.
- `SANDBOX_PROCESS`: available only through a configured workspace binding, a locally allowlisted executable, effective server/local execute permission, explicit per-job approval, and the Linux Bubblewrap/prlimit sandbox.

Workspace operations intersect server-granted permissions with local permissions. Local workspace paths, keys, permissions, and executable allowlists remain on the Runtime host; they are not uploaded to the API. Delete and process execution require explicit approval. File operations use Linux descriptor-anchored access to prevent path traversal and symlink escapes.

## Platform constraints

The current secure workspace implementation and process sandbox are Linux-only. The Runtime refuses to run as root. Process execution requires Bubblewrap, prlimit, unprivileged user namespaces, and a dedicated unprivileged OS account. A Windows or macOS system installer does not imply native Runtime support on those operating systems.

## Run

Build with `pnpm --filter @free-ai/ai-runtime build`. Start as a dedicated unprivileged OS account with:

- `FREEAI_API_URL`: API base URL. HTTPS is required except for loopback development.
- `FREEAI_PAIRING_CODE`: one-time pairing code for initial enrollment only.
- `FREEAI_RUNTIME_IDENTITY_FILE`: optional identity-file path; defaults to `$HOME/.config/free-ai/runtime-device.json`.
- `FREEAI_RUNTIME_HEARTBEAT_MS`: optional heartbeat interval from 1,000 to 60,000 ms; defaults to 5,000 ms.
- `FREEAI_WORKSPACE_BINDINGS_FILE`: optional path to the local workspace-binding JSON file.

The Runtime stores its device identity in an owner-only file and rejects unsafe file ownership/permissions. Pairing codes are consumed once. Never place credentials in source control, command history, or logs.

## Local workspace binding

Protect the JSON file with owner-only permissions and keep it outside project repositories. Example:

```json
{
  "project-a": {
    "path": "/srv/free-ai/workspaces/project-a",
    "workspaceKey": "provisioned-workspace-key",
    "permissions": {
      "read": true,
      "write": true,
      "delete": false,
      "execute": false
    },
    "commands": {}
  }
}
```

The API-supplied workspace alias/key and permission envelope must match this local binding. Effective permissions are the intersection of server and local grants. To enable process execution, set `execute` to true and define a narrow command map, for example `"commands": { "node": "/usr/bin/node" }`. Only command keys in this local map can be requested. Process jobs still require per-job approval and are executed in the restricted sandbox.

## Security boundary

- The API remains authoritative for authentication, tenant/project authorization, and server-side job grants.
- The Runtime does not own provider credentials or model routing.
- Workspace file access is not process isolation; untrusted commands must use `SANDBOX_PROCESS`.
- The default process profile has no network access. Any future network-enabled engine profile requires separate authorization and risk review.
- Runtime revocation invalidates the device credential and requests cancellation of queued/running jobs.

## Verification status

The current repository policy excludes tracked automated test files and fixtures. This README therefore documents implemented source behavior, not automated test coverage. CI performs build/static/security/configuration validation but does not provide Runtime integration or sandbox acceptance coverage. See [current release status](../../docs/STATUS.md).
