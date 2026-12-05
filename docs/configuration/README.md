# Configuration

Copy `.env.example` (local) or `.env.docker.example` (Compose). The installer generates secrets for you in a private `.env`. **Provider API keys never go in files**; add them in the web console, where they are encrypted at rest.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection for the API and Prisma |
| `BOOTSTRAP_TOKEN` | One-time token for creating the first owner |
| `SECRETS_MASTER_KEY` | Base64 of exactly 32 random bytes; encrypts stored provider keys |
| `SECRETS_KEY_VERSION` | Label for the master key (default `v1`) |
| `SECRETS_KEYRING`, `SECRETS_ACTIVE_KEY_VERSION` | Optional rotation: `v1:<b64>,v2:<b64>` and the version for new secrets |
| `API_HOST`, `API_PORT` | API listen address (default `127.0.0.1:3000`) |
| `WEB_HOST`, `WEB_PORT` | Web server (default `127.0.0.1:4173`) |
| `WEB_ORIGIN` | Must equal the origin the browser uses for the web console (CORS/CSRF) |
| `API_BASE_URL` | API origin used by the browser; empty when a reverse proxy serves both on one origin |
| `FREE_AI_API_PORT`, `FREE_AI_WEB_PORT` | Compose host ports (installer assigns per-user values) |
| `LOG_LEVEL` | `info` by default |

`REDIS_URL`, `OBJECT_STORAGE_*` and `SECRET_MANAGER_REFERENCE` are reserved; the current app does not use them.

## Generating a master key

```bash
openssl rand -base64 32
```

Keep it secret and backed up. Rotating: add a new version to `SECRETS_KEYRING`, set `SECRETS_ACTIVE_KEY_VERSION`, keep old versions while old secrets exist. A tool to re-encrypt existing rows is not built.

## Platform policy (in the console)

Platform owners enable **custom providers** and **local models** under **Models → Platform-wide policy**. Until they are enabled, adding an external system fails with `CUSTOM_PROVIDERS_DISABLED` (and the console explains it).
