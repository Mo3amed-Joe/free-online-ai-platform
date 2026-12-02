#!/usr/bin/env bash
set -Eeuo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMP_ROOT="$(mktemp -d)"
trap 'rm -rf "$TMP_ROOT"' EXIT

INSTALL="$TMP_ROOT/install"
BIN="$TMP_ROOT/bin"
MOCK_BIN="$TMP_ROOT/mock-bin"
mkdir -p "$INSTALL/scripts" "$BIN" "$MOCK_BIN" "$TMP_ROOT/home"
cp "$REPO_ROOT/scripts/free-ai" "$INSTALL/scripts/free-ai"
chmod +x "$INSTALL/scripts/free-ai"
cp "$REPO_ROOT/package.json" "$INSTALL/package.json"
: > "$INSTALL/compose.yaml"
ln -s "$INSTALL/scripts/free-ai" "$BIN/free-ai"

cat > "$MOCK_BIN/docker" <<'MOCK'
#!/usr/bin/env bash
set -Eeuo pipefail
printf '%s\n' "$*" >> "$MOCK_DOCKER_LOG"
if [[ "$1" == "compose" && "${2:-}" == "version" ]]; then
  echo "Docker Compose version v2"
  exit 0
fi
case " $* " in
  *" exec -T db pg_dump "*)
    if [[ "${MOCK_FAIL_DUMP:-0}" == "1" ]]; then
      echo "mock pg_dump failure" >&2
      exit 1
    fi
    printf 'mock postgres dump\n'
    ;;
  *) exit 0 ;;
esac
MOCK
chmod +x "$MOCK_BIN/docker"

export HOME="$TMP_ROOT/home"
export MOCK_DOCKER_LOG="$TMP_ROOT/docker.log"
export PATH="$MOCK_BIN:$PATH"

version_output="$("$BIN/free-ai" --version)"
grep -q '0.1.0' <<< "$version_output"
grep -q 'source archive' <<< "$version_output"

backup="$TMP_ROOT/verified-backup.sql.gz"
"$BIN/free-ai" backup "$backup"
gzip -t "$backup"
grep -q -- "--project-directory $INSTALL" "$MOCK_DOCKER_LOG"
grep -q -- "-f $INSTALL/compose.yaml" "$MOCK_DOCKER_LOG"

failed_backup="$TMP_ROOT/failed-backup.sql.gz"
if MOCK_FAIL_DUMP=1 "$BIN/free-ai" backup "$failed_backup"; then
  echo "Expected the mocked database dump to fail." >&2
  exit 1
fi
[[ ! -e "$failed_backup" ]]
if compgen -G "$failed_backup.tmp.*" >/dev/null; then
  echo "Failed backup left a temporary artifact behind." >&2
  exit 1
fi

echo "System CLI symlink, version, backup integrity and failure cleanup: PASS"
