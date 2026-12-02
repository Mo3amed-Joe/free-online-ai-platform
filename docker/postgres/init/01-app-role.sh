#!/usr/bin/env bash
set -Eeuo pipefail

: "${APP_DB_PASSWORD:?APP_DB_PASSWORD must be provided to the PostgreSQL container}"

psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=app_password="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE freeai_app LOGIN PASSWORD :'app_password' NOSUPERUSER NOBYPASSRLS;
ALTER DATABASE free_ai_platform OWNER TO freeai_app;
ALTER SCHEMA public OWNER TO freeai_app;
GRANT CONNECT ON DATABASE free_ai_platform TO freeai_app;
SQL
