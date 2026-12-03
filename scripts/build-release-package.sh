#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="${1:-$ROOT/release-artifacts}"
OUTPUT_DIR="$(mkdir -p "$OUTPUT_DIR" && cd "$OUTPUT_DIR" && pwd)"
VERSION="${RELEASE_VERSION:-$(cd "$ROOT" && node -p "require('./package.json').version")}"
ARCHIVE="$OUTPUT_DIR/free-online-ai-platform-$VERSION.tar.gz"
CHECKSUM="$ARCHIVE.sha256"
MANIFEST="$OUTPUT_DIR/free-online-ai-platform-$VERSION.manifest.json"
BUNDLE_ARCHIVE="$OUTPUT_DIR/platform-source.tar.gz"
BUNDLE_CHECKSUM="$OUTPUT_DIR/platform-source.sha256"
BUNDLE_MANIFEST="$OUTPUT_DIR/platform-source.manifest.json"

command -v gzip >/dev/null || { echo "GZIP_REQUIRED" >&2; exit 2; }
command -v git >/dev/null || { echo "GIT_REQUIRED" >&2; exit 2; }
for required in package.json pnpm-lock.yaml README.md LICENSE NOTICE SECURITY.md PRIVACY.md apps/api/package.json apps/web/package.json packages/cli/bin/free-ai.js; do
  [[ -f "$ROOT/$required" ]] || { echo "SOURCE_PACKAGE_INPUT_MISSING:$required" >&2; exit 2; }
done
[[ ! -e "$ARCHIVE" && ! -e "$CHECKSUM" && ! -e "$MANIFEST" && ! -e "$BUNDLE_ARCHIVE" && ! -e "$BUNDLE_CHECKSUM" && ! -e "$BUNDLE_MANIFEST" ]] || { echo "REFUSING_TO_OVERWRITE_RELEASE_ARTIFACT" >&2; exit 2; }

TEMP_TAR="$(mktemp "$OUTPUT_DIR/.free-ai-package.XXXXXX")"
TEMP_GZ="$(mktemp "$OUTPUT_DIR/.free-ai-package-gzip.XXXXXX")"
TEMP_SUM="$(mktemp "$OUTPUT_DIR/.free-ai-package-sum.XXXXXX")"
cleanup() { rm -f -- "$TEMP_TAR" "$TEMP_GZ" "$TEMP_SUM"; }
trap cleanup EXIT

# Package tracked source files only; exclude tests, secrets, and generated artifacts.
# Git archive is portable across GNU tar and BSD tar hosts and includes tracked files only.
git -C "$ROOT" archive --format=tar --output="$TEMP_TAR" HEAD

gzip -n -9 -c "$TEMP_TAR" > "$TEMP_GZ"
mv -- "$TEMP_GZ" "$ARCHIVE"
ARCHIVE_NAME="$(basename "$ARCHIVE")"
ARCHIVE_SHA256="$(cd "$OUTPUT_DIR" && node -e 'const fs=require("node:fs");const crypto=require("node:crypto");const hash=crypto.createHash("sha256");const stream=fs.createReadStream(process.argv[1]);stream.on("data",chunk=>hash.update(chunk));stream.on("end",()=>process.stdout.write(hash.digest("hex")));' "$ARCHIVE_NAME")"
printf '%s  %s\n' "$ARCHIVE_SHA256" "$ARCHIVE_NAME" > "$TEMP_SUM"
mv -- "$TEMP_SUM" "$CHECKSUM"
COMMIT_SHA="$(git -C "$ROOT" rev-parse HEAD)"
(cd "$OUTPUT_DIR" && MANIFEST_NAME="$(basename "$MANIFEST")" VERSION="$VERSION" COMMIT_SHA="$COMMIT_SHA" ARCHIVE_NAME="$ARCHIVE_NAME" ARCHIVE_SHA256="$ARCHIVE_SHA256" node -e 'const fs=require("node:fs"); fs.writeFileSync(process.env.MANIFEST_NAME, JSON.stringify({schemaVersion:1,product:"Free Online AI Platform",package:"free-online-ai-platform",version:process.env.VERSION,repository:"online-life/free-online-ai-platform",commit:process.env.COMMIT_SHA,archive:process.env.ARCHIVE_NAME,sha256:process.env.ARCHIVE_SHA256},null,2)+String.fromCharCode(10),{flag:"wx",mode:0o644})')
chmod 0644 "$ARCHIVE" "$CHECKSUM" "$MANIFEST"
cp "$ARCHIVE" "$BUNDLE_ARCHIVE"
cp "$CHECKSUM" "$BUNDLE_CHECKSUM"
cp "$MANIFEST" "$BUNDLE_MANIFEST"
chmod 0644 "$BUNDLE_ARCHIVE" "$BUNDLE_CHECKSUM" "$BUNDLE_MANIFEST"
echo "SOURCE_PACKAGE=$ARCHIVE"
echo "SHA256_FILE=$CHECKSUM"
echo "RELEASE_MANIFEST=$MANIFEST"
echo "DESKTOP_SOURCE_BUNDLE=$BUNDLE_ARCHIVE"
echo "PACKAGE_VERSION=$VERSION"
