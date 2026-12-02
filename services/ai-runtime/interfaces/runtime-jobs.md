# Runtime Job Interface

The API dispatches authenticated jobs to enrolled Runtime devices over outbound polling. Each job has a stable identifier, tenant/project/workspace scope, kind, payload, and idempotency key. The Runtime reports `RUNNING`, `SUCCEEDED`, `FAILED`, or `CANCELLED` using its device credential. API authorization and project grants remain authoritative.

## Registered handlers

| Job kind | Availability | Behavior |
| --- | --- | --- |
| `RUNTIME_HEALTH_CHECK` | Always registered | Returns basic Runtime health, OS, architecture, and Node.js version. |
| `WORKSPACE_LIST` | Requires local workspace bindings | Lists entries under the bound workspace root, subject to effective read permission. |
| `WORKSPACE_READ` | Requires local workspace bindings | Reads a bounded file under the bound workspace root. |
| `WORKSPACE_WRITE` | Requires local workspace bindings | Writes a bounded file using descriptor-anchored parent access and atomic replacement. |
| `WORKSPACE_DELETE` | Requires local workspace bindings | Deletes an approved file only when both local and server delete permissions allow it. |
| `SANDBOX_PROCESS` | Requires local workspace bindings and Linux sandbox prerequisites | Runs an explicitly approved, locally allowlisted executable with bounded resources inside Bubblewrap/prlimit isolation. |

Workspace handlers are registered only when `FREEAI_WORKSPACE_BINDINGS_FILE` is set and successfully loaded. Otherwise, only the health handler is available. Local paths, workspace keys, local permissions, and command allowlists remain on the Runtime host. Effective permissions are the intersection of local configuration and server grants.

## Cancellation and reporting

The Runtime relays handler progress while a job is running, observes cancellation requests during heartbeat polling, aborts the active handler signal, and reports terminal state. Process termination depends on the active handler honoring its abort signal and the sandbox child-process lifecycle; do not assume arbitrary third-party child processes are forcibly terminated without verification.

## Platform limits

Workspace filesystem access and Bubblewrap process execution are Linux-only. The Runtime refuses root execution. Native Windows/macOS workspace and sandbox handlers are not implemented or certified. These job descriptions do not imply that the complete agent tool bridge or durable worker orchestration is production-complete.
