# ⚡ mktViewAI — SaaS AI Agent Platform

> **Production-Ready Multi-Client AI Agent Management Platform**  
> Scalable, ultra-lean process-per-client architecture (<10MB RAM per client) supporting up to 50 active clients on a single low-cost VPS ($4–$10/mo) or local dev laptop.

---

## 🌟 Executive Overview & Architectural Decisions

`mktViewAI` is a white-labeled SaaS platform designed for managing dedicated AI agent instances per client.

### Key Decisions & Core Principles

1. **Terminology Standard**:
   - Uses **"Clientes" (Clients/Customers)** across all UIs, API endpoints, and database schemas.

2. **100% White-Labeling (Marca Blanca)**:
   - The underlying engine binary is isolated and executed as `./mktview-agent` (configured via `AGENT_BINARY_PATH`).
   - **Log Sanitizer**: Automatic real-time stdout/stderr log filtering in `ProcessManager` ensures third-party engine names are stripped before rendering to clients.

3. **Managed API Key & Security Model**:
   - **Zero Client API Key Visibility**: Clients **NEVER** see, configure, or manage API keys.
   - **Centralized Admin Management**: The Platform Owner sets and updates provider API keys in the Admin Console.
   - **Encryption at Rest**: API keys are encrypted with **AES-256-GCM** in the SQLite database and injected exclusively into process environment variables (`PICOCLAW_LLM_API_KEY`).
   - **Visual Connection Badge**: Clients see a prominent visual badge: **"IA CONECTADA 🟢"** or **"IA DESCONECTADA 🔴"**.

4. **Supported LLM Providers**:
   - **OpenRouter API** (`https://openrouter.ai/api/v1`): multi-provider model access (GPT-4o Mini, Claude 3.5 Sonnet, DeepSeek R1, Llama 3.3 70B).
   - **OpenAI API** (`https://api.openai.com/v1`) and **Anthropic API** (`https://api.anthropic.com/v1`) direct endpoints.

5. **Ultra-Lean Resource Footprint**:
   - **Database**: SQLite via Prisma (`prisma/dev.db`) for zero RAM overhead.
   - **Frontends**: Next.js App Router with static export (`output: 'export'`) served statically via Nginx or local dev server.
   - **Backend**: Single Node.js Control Plane API (`apps/api`) running on port `3001`.
   - **Agent Engine**: Isolated Go binary process per client (~10MB RAM each). 50 active clients consume <600MB RAM total.

---

## 🏗️ Monorepo Architecture

```
mktViewAI/
├── apps/
│   ├── api/             # Express + Prisma + SQLite Control Plane API (Port 3001)
│   ├── tenant-ui/       # Next.js Client Dashboard & Chat Interface (Port 3002)
│   └── admin-ui/        # Next.js Owner Administration Console (Port 3003)
├── packages/
│   └── shared/          # Shared TypeScript types, constants & validation schemas
├── docker/
│   ├── docker-compose.yml # Nginx + Control Plane API compose stack
│   └── nginx/           # Reverse proxy configuration with SSL support
├── infra/
│   ├── setup-vps.sh     # Idempotent Hetzner / DigitalOcean VPS setup script
│   └── deploy.sh        # Zero-downtime deployment script
└── scripts/
    ├── dev-setup.sh     # One-command developer setup script
    └── download-picoclaw.sh # White-labeled agent binary downloader
```

---

## 🚀 Quick Start Guide (Local Development)

### 1. Prerequisite Setup
Ensure Node.js v18+ and `npm` are installed.

```bash
# Clone and setup environment
bash scripts/dev-setup.sh
```

### 2. Start Development Servers

```bash
# Terminal 1: Start Control Plane API (Port 3001)
npm run dev

# Terminal 2: Start Client Dashboard (Port 3002)
npm run dev:tenant-ui

# Terminal 3: Start Owner Admin Console (Port 3003)
npm run dev:admin-ui
```

### 3. Access Application UIs

- 👤 **Client Portal (Login)**: `http://localhost:3002/login`
- 👑 **Admin Console (Login)**: `http://localhost:3003/login`
- ⚙️ **Control Plane API**: `http://localhost:3001/api/health`

### 4. Initialize the Database

```bash
npm run db:push   # create/update schema
npm run db:seed   # create accounts from environment (see .env / .env.example)
```

`npm run db:seed` is idempotent; use `SEED_FORCE=true` to wipe and reseed.

---

## 🔐 Accounts & Real Provisioning Flow

Accounts are configured through environment variables (`.env`), never hardcoded:

- **Admin (Console Owner)** — `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` (defaults `admin@mktview.ai`).
- **Client account** — `SEED_CLIENT_EMAIL` / `SEED_CLIENT_PASSWORD` (defaults `cliente@mktview.ai`).

Both portals authenticate with email + password only. The client portal accepts client accounts; the admin console accepts admin accounts.

**Important — provider API keys are real data, not fake:** the seed creates the client tenant *without* a provider key. To bring a client online:

1. Log into the Admin Console → **Gestión de Clientes** → **Aprovisionar Nuevo Cliente** (or edit an existing client) and enter a real provider API key (OpenRouter / OpenAI / Anthropic). It is stored encrypted with AES-256-GCM.
2. The client dashboard performs a real connectivity check against the provider and shows **IA CONECTADA / IA DESCONECTADA** accordingly.
3. Chat requests are sent to the real LLM provider API and token usage/cost is recorded per client for billing.

The optional per-tenant agent binary (`AGENT_BINARY_PATH`) supervises long-running agent processes; when no binary is deployed, process supervision reports that honestly instead of simulating a process.

---

## 🛡️ Security & Production Best Practices

- [x] **Signed session tokens (HMAC-SHA256, TTL configurable)**: validated on every API request; clients are scoped to their own tenant only.
- [x] **Role-enforced routes**: management, provisioning and system metrics are admin-only; clients can only read their own service and use the chat.
- [x] **AES-256-GCM Encryption**: API keys encrypted at rest, never returned to the client UI.
- [x] **CORS allowlist**: origins configured via `CORS_ORIGINS`.
- [x] **Sandboxed Workspaces**: each client agent executes inside an isolated workspace directory (`data/tenants/{id}/workspace`) with command execution blacklisting (`rm -rf`, `dd`, `shutdown`).
- [x] **Ring-Buffer Log Sanitization**: max 500 lines per client process in memory with automatic third-party brand stripping.
- [x] **Process Supervision**: automatic auto-restart on process failure with exponential backoff.
- [x] **Static Export Frontends**: zero Node.js runtime overhead on frontend servers.

---

## 📜 Documentation

For full architectural specifications, implementation workflows, and deployment guides, see [`IMPLEMENTATION_GUIDE.md`](file:///Users/joriza/Desktop/Repos/mktViewAI/IMPLEMENTATION_GUIDE.md).
