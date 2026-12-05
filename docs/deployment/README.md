# Deployment

## Supported today

**Docker Compose on one host**, through `./scripts/free-ai` (see [Installation](../installation/README.md)). Compose runs three services: `postgres` (16), `api` and `web`, with host ports bound to loopback.

- Put a reverse proxy with TLS in front if you expose it beyond localhost, and set `WEB_ORIGIN` and `API_BASE_URL` to the public origins.
- Back up with `./scripts/free-ai backup` and keep `.env` (it holds the encryption key) with the backup. Restore scripts live in `scripts/`.
- `free-ai update` pulls the selected Git ref and rebuilds. Release-archive upgrades are intentionally disabled until a transactional migration/rollback flow exists.

## Compose hardening

`compose.yaml` gives every service a restart policy, health check, memory limit, `init`, a 30 s stop grace period and rotated logs. The database publishes no port. `api` and `web` bind to loopback only, run as the non-root `node` user, and drop all Linux capabilities. The API starts through `exec`, so it receives `SIGTERM`, stops accepting work, closes idle sockets and exits; it is forced to exit after 25 s if a stream is still open. Memory limits can be changed with `FREE_AI_API_MEMORY`, `FREE_AI_WEB_MEMORY` and `FREE_AI_DB_MEMORY`.

Verified: the file parses with `docker compose config`, and static tests check the settings above. **Not verified:** the stack has not been started in this audit, so health checks, limits and shutdown timing are untested in practice.

See [Release, signing and update architecture](release-and-update.md) for the pipeline and its gaps.

## Not supported / not built

Kubernetes manifests, managed cloud templates, multi-node or HA setups, published container images, signed installers, auto-update.
