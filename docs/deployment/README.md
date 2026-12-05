# Deployment

## Supported today

**Docker Compose on one host**, through `./scripts/free-ai` (see [Installation](../installation/README.md)). Compose runs three services: `postgres` (16), `api` and `web`, with host ports bound to loopback.

- Put a reverse proxy with TLS in front if you expose it beyond localhost, and set `WEB_ORIGIN` and `API_BASE_URL` to the public origins.
- Back up with `./scripts/free-ai backup` and keep `.env` (it holds the encryption key) with the backup. Restore scripts live in `scripts/`.
- `free-ai update` pulls the selected Git ref and rebuilds. Release-archive upgrades are intentionally disabled until a transactional migration/rollback flow exists.

See [Release, signing and update architecture](release-and-update.md) for the pipeline and its gaps.

## Not supported / not built

Kubernetes manifests, managed cloud templates, multi-node or HA setups, published container images, signed installers, auto-update.
