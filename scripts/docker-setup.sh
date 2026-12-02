#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

fail() { printf 'ERROR: %s\n' "$1" >&2; exit 2; }
command -v docker >/dev/null 2>&1 || fail "Docker is required. Install Docker Engine/Desktop first."
docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 is required."
command -v openssl >/dev/null 2>&1 || fail "OpenSSL is required to generate local secrets."
command -v curl >/dev/null 2>&1 || fail "curl is required for startup health checks."

if [[ ! -e .env ]]; then
  umask 077
  admin_password="$(openssl rand -hex 32)"
  app_password="$(openssl rand -hex 32)"
  bootstrap_token="$(openssl rand -hex 32)"
  master_key="$(openssl rand -base64 32 | tr -d '\n')"
  {
    printf 'POSTGRES_ADMIN_PASSWORD=%s\n' "$admin_password"
    printf 'APP_DB_PASSWORD=%s\n' "$app_password"
    printf 'BOOTSTRAP_TOKEN=%s\n' "$bootstrap_token"
    printf 'SECRETS_MASTER_KEY=%s\n' "$master_key"
  } > .env
  chmod 0600 .env
  printf 'Created private .env with fresh random credentials (mode 0600).\n'
else
  chmod 0600 .env
  printf 'Using existing .env; it was not overwritten.\n'
fi

docker compose config --quiet
docker compose up --build --detach

printf '\nWaiting for API and web health checks'
healthy=0
for attempt in $(seq 1 60); do
  if curl --fail --silent http://127.0.0.1:3000/api/v1/health >/dev/null &&
     curl --fail --silent http://127.0.0.1:4173/health >/dev/null; then
    healthy=1
    break
  fi
  printf '.'
  sleep 5
done
printf '\n'

if [[ "$healthy" != "1" ]]; then
  docker compose ps
  docker compose logs --tail=100 api db web
  fail "The API and web console did not become healthy within 5 minutes. Review the logs above."
fi

printf '\nFree AI Mr. Joe Platform services are healthy.\n'
printf 'Web:        http://127.0.0.1:4173\n'
printf 'API health: http://127.0.0.1:3000/api/v1/health\n'
printf '\nRead the one-time owner bootstrap token from the private .env file:\n'
printf "  grep '^BOOTSTRAP_TOKEN=' .env\n"
printf '\nFollow logs: docker compose logs -f api web\n'
printf 'Stop safely: docker compose down (preserves the PostgreSQL volume)\n'
printf 'Keep the exact SECRETS_MASTER_KEY backed up securely; losing it makes stored provider credentials unreadable.\n'
