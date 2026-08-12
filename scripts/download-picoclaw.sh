#!/bin/bash
# ─────────────────────────────────────────────────
# Download & White-label mktView AI Agent Engine
# ─────────────────────────────────────────────────
set -euo pipefail

cd "$(dirname "$0")/.."

OS=$(uname -s)
ARCH=$(uname -m)

case $OS in
  Darwin) PC_OS="Darwin" ;;
  Linux)  PC_OS="Linux" ;;
  *)      echo "❌ Unsupported OS: $OS"; exit 1 ;;
esac

case $ARCH in
  x86_64)  PC_ARCH="x86_64" ;;
  arm64)   PC_ARCH="arm64" ;;
  aarch64) PC_ARCH="arm64" ;;
  *)       echo "❌ Unsupported architecture: $ARCH"; exit 1 ;;
esac

ASSET_NAME="picoclaw_${PC_OS}_${PC_ARCH}.tar.gz"
URL="https://github.com/sipeed/picoclaw/releases/latest/download/${ASSET_NAME}"

echo "→ Downloading mktView AI Agent Engine binary for ${PC_OS}/${PC_ARCH}..."

TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT

curl -L -o "$TMP_DIR/$ASSET_NAME" "$URL" || {
  echo "❌ Download failed."
  exit 1
}

tar -xzf "$TMP_DIR/$ASSET_NAME" -C "$TMP_DIR"

if [ ! -f "$TMP_DIR/picoclaw" ]; then
  echo "❌ Extracted archive does not contain the 'picoclaw' binary."
  exit 1
fi

mv "$TMP_DIR/picoclaw" mktview-agent
chmod +x mktview-agent
echo "✅ mktView AI Agent Engine saved to ./mktview-agent"
