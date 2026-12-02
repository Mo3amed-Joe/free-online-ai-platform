#!/usr/bin/env bash
set -Eeuo pipefail
REPO="https://github.com/online-life/free-online-ai-platform.git"
REF="${FREE_AI_REF:-main}"
MODE="user"
START=1
while (($#)); do
  case "$1" in
    --system) MODE="system";;
    --user) MODE="user";;
    --ref) shift; REF="${1:?--ref requires a branch or tag}";;
    --no-start) START=0;;
    -h|--help) echo "Usage: install.sh [--user|--system] [--ref BRANCH_OR_TAG] [--no-start]"; exit 0;;
    *) echo "Unknown option: $1" >&2; exit 2;;
  esac
  shift
done
command -v git >/dev/null 2>&1 || { echo "Git is required. Install Git and rerun." >&2; exit 2; }
command -v docker >/dev/null 2>&1 || { echo "Docker Engine/Desktop is required. Install and start Docker first." >&2; exit 2; }
docker compose version >/dev/null 2>&1 || { echo "Docker Compose v2 is required." >&2; exit 2; }
command -v openssl >/dev/null 2>&1 || { echo "OpenSSL is required." >&2; exit 2; }
if [[ "$MODE" == "system" ]]; then
  [[ "$EUID" -eq 0 ]] || { echo "Run with sudo for --system, or use the default --user install." >&2; exit 2; }
  TARGET="/opt/free-online-ai-platform"
  BIN="/usr/local/bin"
else
  TARGET="${FREE_AI_HOME:-$HOME/.local/share/free-online-ai-platform}"
  BIN="${FREE_AI_BIN:-$HOME/.local/bin}"
fi
if [[ -z "${FREE_AI_HOME:-}" ]]; then
  LEGACY_TARGET="$HOME/.local/share/free-ai-platform"
  [[ "$MODE" == "system" ]] && LEGACY_TARGET="/opt/free-ai-platform"
  if [[ -e "$LEGACY_TARGET" && "$LEGACY_TARGET" != "$TARGET" ]]; then
    echo "A legacy Free AI installation exists at $LEGACY_TARGET." >&2
    echo "Use its existing free-ai command and back up its database before any migration." >&2
    exit 2
  fi
fi
if [[ -e "$TARGET" ]]; then
  echo "Install directory already exists: $TARGET" >&2
  echo "Use 'free-ai update' from the existing installation, or choose FREE_AI_HOME." >&2
  exit 2
fi
mkdir -p "$(dirname "$TARGET")" "$BIN"
git clone --depth 1 --branch "$REF" "$REPO" "$TARGET"
chmod 700 "$TARGET"
chmod +x "$TARGET/scripts/free-ai" "$TARGET/scripts/docker-setup.sh"
ln -s "$TARGET/scripts/free-ai" "$BIN/free-ai"
if [[ "$MODE" == "user" && ":$PATH:" != *":$BIN:"* ]]; then
  echo "Add this to your shell profile to use 'free-ai' from any directory:"
  echo "  export PATH=\"$BIN:\$PATH\""
fi
echo
echo "Free Online AI Platform installed in: $TARGET"
echo "Command: $BIN/free-ai"
if [[ "$START" -eq 1 ]]; then "$BIN/free-ai" install; else echo "Start later with: $BIN/free-ai install"; fi
