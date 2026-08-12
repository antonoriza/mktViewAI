#!/bin/bash
# ─────────────────────────────────────────────────
# Download & White-label mktView AI Agent Engine
# ─────────────────────────────────────────────────
set -euo pipefail

cd "$(dirname "$0")/.."

OS=$(uname -s | tr '[:upper:]' '[:lower:]')
ARCH=$(uname -m)

case $ARCH in
  x86_64)  PC_ARCH="amd64" ;;
  arm64)   PC_ARCH="arm64" ;;
  aarch64) PC_ARCH="arm64" ;;
  *)       echo "❌ Unsupported architecture: $ARCH"; exit 1 ;;
esac

BINARY_NAME="picoclaw-${OS}-${PC_ARCH}"
URL="https://github.com/sipeed/picoclaw/releases/latest/download/${BINARY_NAME}"

echo "→ Downloading mktView AI Agent Engine binary for ${OS}/${PC_ARCH}..."

curl -L -o mktview-agent "$URL" 2>/dev/null || {
  echo "❌ Download failed."
  exit 1
}

chmod +x mktview-agent
echo "✅ mktView AI Agent Engine saved to ./mktview-agent"
