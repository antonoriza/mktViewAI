#!/bin/bash
# ─────────────────────────────────────────────────
# Deploy script — run on VPS after each git push
# Usage: ssh mktviewai@your-vps 'cd ~/app && bash infra/deploy.sh'
# ─────────────────────────────────────────────────
set -euo pipefail

cd "$(dirname "$0")/.."

echo "═══ Deploying mktViewAI ═══"

git pull origin main

echo "→ Building Docker images..."
docker compose -f docker/docker-compose.yml build

echo "→ Starting services..."
docker compose -f docker/docker-compose.yml up -d

echo "→ Running database migrations..."
docker compose -f docker/docker-compose.yml exec api npx prisma db push

echo ""
echo "✅ Deployed. Check: docker compose -f docker/docker-compose.yml logs -f"
