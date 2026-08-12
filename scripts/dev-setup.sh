#!/bin/bash
# ─────────────────────────────────────────────────
# Local Development Setup (macOS)
# Run: bash scripts/dev-setup.sh
# ─────────────────────────────────────────────────
set -euo pipefail

cd "$(dirname "$0")/.."

echo "═══ mktViewAI — Local Dev Setup ═══"

# 1. Check Node.js
if ! command -v node &>/dev/null; then
  echo "❌ Node.js not found. Install via: brew install node"
  exit 1
fi
echo "✓ Node.js $(node -v)"

# 2. Copy .env
if [ ! -f .env ]; then
  cp .env.example .env
  # Generate encryption key
  ENCRYPTION_KEY=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
  if [[ "$OSTYPE" == "darwin"* ]]; then
    sed -i '' "s/^ENCRYPTION_KEY=.*/ENCRYPTION_KEY=${ENCRYPTION_KEY}/" .env
  else
    sed -i "s/^ENCRYPTION_KEY=.*/ENCRYPTION_KEY=${ENCRYPTION_KEY}/" .env
  fi
  echo "✓ Created .env with generated ENCRYPTION_KEY"
else
  echo "✓ .env already exists"
fi

# 3. Install dependencies
echo "→ Installing dependencies..."
npm install

# 4. Build shared package
echo "→ Building shared package..."
npm run build --workspace=packages/shared

# 5. Setup database
echo "→ Setting up database..."
mkdir -p apps/api/data
npx prisma db push --schema=apps/api/prisma/schema.prisma

# 6. Create tenant data directory
mkdir -p data/tenants

echo ""
echo "✅ Setup complete. Run:"
echo "  npm run dev              # API on :3001"
echo "  npm run dev:tenant-ui    # Tenant UI on :3002"
echo "  npm run dev:admin-ui     # Admin UI on :3003"
