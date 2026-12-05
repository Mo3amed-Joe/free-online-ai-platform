# Troubleshooting

Start with `./scripts/free-ai doctor` and `./scripts/free-ai logs`.

| Symptom | Cause and fix |
| --- | --- |
| Console says "API not connected" | API not running, or `API_BASE_URL` wrong. Check `free-ai status` and the address from `free-ai api-url` |
| Browser blocks requests (CORS/CSRF) | `WEB_ORIGIN` must equal the exact origin in the address bar |
| First-run setup button missing | An owner already exists; sign in instead |
| `bootstrap token invalid` | Use the `BOOTSTRAP_TOKEN` from the private `.env`; it works once |
| `CUSTOM_PROVIDERS_DISABLED` | A platform owner must enable custom providers (and local models) under **Models → Platform-wide policy** |
| "Run Test connection first" on Enable | Enabling needs a successful check. Test, then enable |
| Test fails with an error code | The upstream refused or is down. Check the base URL ends where the system serves `/models` (usually `/v1`) and the key is right |
| Connection was fine, now "Not tested" | Editing an endpoint or key resets the check. Test again |
| Docker: local runtime not found | Inside a container `127.0.0.1` is the container. Use the host address (for example `host.docker.internal`) |
| `MODEL_BLOCKED_BY_FREE_ONLY_POLICY` | The model's cost class is not free/local, or unknown. Free routing intentionally refuses it |
| `PROVIDER_HEALTH_CHECK_REQUIRED` | The last successful check is older than 5 minutes or failed. Run Test connection |
| Stored keys cannot be decrypted after a restore | The master key differs. Restore the original `.env` |
| Detection shows nothing | The runtime is not running, listens on another port, or only on another host |
