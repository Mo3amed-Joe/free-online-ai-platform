#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

fail() { printf 'ERROR: %s\n' "$1" >&2; exit 2; }
command -v docker >/dev/null 2>&1 || fail "Docker is required. Install Docker Engine/Desktop first."
docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 is required."
command -v openssl >/dev/null 2>&1 || fail "OpenSSL is required to generate local secrets."
command -v curl >/dev/null 2>&1 || fail "curl is required for startup health checks."

port_is_free() { ! (echo >/dev/tcp/127.0.0.1/"$1") >/dev/null 2>&1; }
allocate_port() {
  local start="$1" range_base="$2" candidate offset
  for offset in $(seq 0 9999); do
    candidate=$((range_base + (start - range_base + offset) % 10000))
    if port_is_free "$candidate"; then printf '%s' "$candidate"; return 0; fi
  done
  fail "No free host port was found in the requested local port range."
}

if [[ ! -e .env ]]; then
  umask 077
  admin_password="$(openssl rand -hex 32)"
  app_password="$(openssl rand -hex 32)"
  bootstrap_token="$(openssl rand -hex 32)"
  master_key="$(openssl rand -base64 32 | tr -d '\n')"
  user_id="$(id -u)"
  project_name=freeai-u"$user_id"
  api_port="$(allocate_port "$((30000 + user_id % 10000))" 30000)"
  web_port="$(allocate_port "$((40000 + user_id % 10000))" 40000)"
  {
    printf 'POSTGRES_ADMIN_PASSWORD=%s\n' "$admin_password"
    printf 'APP_DB_PASSWORD=%s\n' "$app_password"
    printf 'BOOTSTRAP_TOKEN=%s\n' "$bootstrap_token"
    printf 'SECRETS_MASTER_KEY=%s\n' "$master_key"
    printf 'COMPOSE_PROJECT_NAME=%s\n' "$project_name"
    printf 'FREE_AI_API_PORT=%s\n' "$api_port"
    printf 'FREE_AI_WEB_PORT=%s\n' "$web_port"
  } > .env
  chmod 0600 .env
  printf 'Created private .env with fresh random credentials (mode 0600).\n'
else
  # Keep the old project name and ports for existing installations and volumes.
  if ! grep -q '^COMPOSE_PROJECT_NAME=' .env; then printf 'COMPOSE_PROJECT_NAME=free-ai-platform\n' >> .env; fi
  if ! grep -q '^FREE_AI_API_PORT=' .env; then printf 'FREE_AI_API_PORT=3000\n' >> .env; fi
  if ! grep -q '^FREE_AI_WEB_PORT=' .env; then printf 'FREE_AI_WEB_PORT=4173\n' >> .env; fi
  chmod 0600 .env
  printf 'Using existing .env; it was not overwritten.\n'
fi

project_name="$(sed -n 's/^COMPOSE_PROJECT_NAME=//p' .env | tail -n 1)"
[[ "$project_name" =~ ^[a-z0-9][a-z0-9_-]*$ ]] || fail "COMPOSE_PROJECT_NAME in .env is invalid."
export COMPOSE_PROJECT_NAME="$project_name"
api_port="$(sed -n 's/^FREE_AI_API_PORT=//p' .env | tail -n 1)"
web_port="$(sed -n 's/^FREE_AI_WEB_PORT=//p' .env | tail -n 1)"
[[ "$api_port" =~ ^[0-9]+$ ]] || fail "FREE_AI_API_PORT in .env is invalid."
[[ "$web_port" =~ ^[0-9]+$ ]] || fail "FREE_AI_WEB_PORT in .env is invalid."
(( api_port >= 1024 && api_port <= 65535 )) || fail "FREE_AI_API_PORT must be between 1024 and 65535."
(( web_port >= 1024 && web_port <= 65535 )) || fail "FREE_AI_WEB_PORT must be between 1024 and 65535."
[[ "$api_port" != "$web_port" ]] || fail "API and web host ports must be different."

docker compose config --quiet
docker compose up --build --detach

printf '\nWaiting for API and web health checks'
healthy=0
for attempt in $(seq 1 60); do
  if curl --fail --silent "http://127.0.0.1:$api_port/api/v1/health" >/dev/null &&
     curl --fail --silent "http://127.0.0.1:$web_port/health" >/dev/null; then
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

printf '\nFree Online AI Platform services are healthy.\n'
printf 'Web:        http://127.0.0.1:%s\n' "$web_port"
printf 'API health: http://127.0.0.1:%s/api/v1/health\n' "$api_port"
printf '\nRead the one-time owner bootstrap token from the private .env file:\n'
printf "  grep '^BOOTSTRAP_TOKEN=' .env\n"
printf '\nFollow logs: docker compose logs -f api web\n'
printf 'Stop safely: docker compose down (preserves this user'\''s PostgreSQL volume)\n'
printf 'Keep the exact SECRETS_MASTER_KEY backed up securely; losing it makes stored provider credentials unreadable.\n'
