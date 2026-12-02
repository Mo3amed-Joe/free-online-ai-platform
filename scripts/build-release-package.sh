#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="${1:-$ROOT/release-artifacts}"
OUTPUT_DIR="$(mkdir -p "$OUTPUT_DIR" && cd "$OUTPUT_DIR" && pwd)"
VERSION="${RELEASE_VERSION:-$(node -p "require('$ROOT/package.json').version")}"
ARCHIVE="$OUTPUT_DIR/free-ai-mr-joe-platform-$VERSION.tar.gz"
CHECKSUM="$ARCHIVE.sha256"

command -v tar >/dev/null || { echo "TAR_REQUIRED" >&2; exit 2; }
command -v gzip >/dev/null || { echo "GZIP_REQUIRED" >&2; exit 2; }
command -v sha256sum >/dev/null || { echo "SHA256SUM_REQUIRED" >&2; exit 2; }
command -v git >/dev/null || { echo "GIT_REQUIRED" >&2; exit 2; }
for required in package.json pnpm-lock.yaml README.md LICENSE NOTICE SECURITY.md PRIVACY.md scripts/install.sh scripts/install.ps1; do
  [[ -f "$ROOT/$required" ]] || { echo "SOURCE_PACKAGE_INPUT_MISSING:$required" >&2; exit 2; }
done
[[ ! -e "$ARCHIVE" && ! -e "$CHECKSUM" ]] || { echo "REFUSING_TO_OVERWRITE_RELEASE_ARTIFACT" >&2; exit 2; }

TEMP_TAR="$(mktemp "$OUTPUT_DIR/.free-ai-package.XXXXXX.tar")"
TEMP_GZ="$(mktemp "$OUTPUT_DIR/.free-ai-package.XXXXXX.gz")"
TEMP_SUM="$(mktemp "$OUTPUT_DIR/.free-ai-package.XXXXXX.sha256")"
cleanup() { rm -f -- "$TEMP_TAR" "$TEMP_GZ" "$TEMP_SUM"; }
trap cleanup EXIT

# Package tracked source files only; exclude tests, secrets, and generated artifacts.
git -C "$ROOT" ls-files -z |
  tar --null -T - --sort=name --mtime='UTC 1970-01-01' --owner=0 --group=0 --numeric-owner \
    --exclude='.git' --exclude='node_modules' --exclude='.venv' --exclude='venv' \
    --exclude='.prelaunch-backups' --exclude='.repair-backups' --exclude='release-artifacts' \
    --exclude='coverage' --exclude='.turbo' --exclude='dist' --exclude='build' --exclude='*.log' --exclude='*.dump' \
    --exclude='*.pem' --exclude='*.key' --exclude='*.p12' --exclude='*.pfx' --exclude='*.crt' \
    --exclude='.env' --exclude='*/.env' --exclude='**/.env' \
    --exclude='models' --exclude='checkpoints' --exclude='*.safetensors' --exclude='*.gguf' \
    --exclude='skill-registry' --exclude='tests' --exclude='**/tests/**' --exclude='**/*.test.*' --exclude='**/*.spec.*' \
    --exclude='vitest.config.*' --exclude='docs/superpowers' \
    -C "$ROOT" -cf "$TEMP_TAR"

gzip -n -9 -c "$TEMP_TAR" > "$TEMP_GZ"
mv -- "$TEMP_GZ" "$ARCHIVE"
(cd "$OUTPUT_DIR" && sha256sum "$(basename "$ARCHIVE")") > "$TEMP_SUM"
mv -- "$TEMP_SUM" "$CHECKSUM"
chmod 0644 "$ARCHIVE" "$CHECKSUM"
echo "SOURCE_PACKAGE=$ARCHIVE"
echo "SHA256_FILE=$CHECKSUM"
echo "PACKAGE_VERSION=$VERSION"
