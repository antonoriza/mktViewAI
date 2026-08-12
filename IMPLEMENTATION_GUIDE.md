# 📘 mktViewAI — Technical Implementation Guide & Architecture Record

> **Official Implementation Specification & Decision Record for mktViewAI SaaS Platform**  
> Target: Full Production MVP for up to 50 Active Clients on Local Laptop / Hetzner or DigitalOcean VPS ($4–$10/mo).

---

## 🎯 Executive Summary & Core Rules

This guide serves as the authoritative technical reference and operational playbook for `mktViewAI`. It documents all architectural choices, business constraints, security rules, and code implementations.

### Mandatory Business Rules & Constraints

1. **Terminology Standard**:
   - The platform exclusively uses the term **"Clientes" (Clients/Customers)**. Terms such as "tenants" or "inquilinos" are omitted from all client-facing text.

2. **API Key Security & Visibility Rule**:
   - Clients **MUST NOT** be able to see, configure, or edit their LLM API Key.
   - The API Key field is **completely removed** from the Client Settings UI (`apps/tenant-ui`).
   - The Platform Owner centrally provisions and manages API keys via the Admin UI (`apps/admin-ui`).
   - The Client Dashboard displays a simple, clear connection badge: **"IA CONECTADA 🟢"** or **"IA DESCONECTADA 🔴"**.

3. **100% White-Labeling (Marca Blanca)**:
   - Clients must never know the name of the underlying Go agent engine.
   - The agent binary is saved and executed as `./mktview-agent` (configured via `AGENT_BINARY_PATH`).
   - All UIs, API responses, and live log streams display **"mktView Engine"** or **"mktView AI Agent"**.
   - `ProcessManager` includes an automatic real-time log sanitizer that strips any third-party engine names from stdout/stderr.

4. **Approved LLM Providers**:
   - **OpenRouter API** (`https://openrouter.ai/api/v1`): Primary multi-provider endpoint (GPT-4o Mini, Claude 3.5 Sonnet, DeepSeek R1, Llama 3.3 70B).
   - **OpenCode API** (`https://api.opencode.ai/v1`): Specialized coding and agentic model provider.

5. **Lean Infrastructure Footprint**:
   - **Database**: SQLite via Prisma (`prisma/dev.db`) for zero memory overhead.
   - **Execution Model**: Process-per-client Go binary child process (~10MB RAM per client). 50 clients require <600MB RAM total.
   - **Frontends**: Next.js static exports (`output: 'export'`) served statically via Nginx.

---

## 🏗️ Architecture & Component Breakdown

### 1. Monorepo Structure

| Package / App | Purpose | Technology | Port |
|---|---|---|---|
| `@mktviewai/shared` | Types, models & constants | TypeScript, Zod | N/A |
| `@mktviewai/api` | Control Plane Backend API | Node.js, Express, Prisma, SQLite | `3001` |
| `@mktviewai/tenant-ui` | Client Dashboard & Chat | Next.js 15 App Router (Static Export) | `3002` |
| `@mktviewai/admin-ui` | Platform Owner Console | Next.js 15 App Router (Static Export) | `3003` |

---

### 2. Control Plane Backend API (`apps/api`)

#### Core Services

1. **`ProcessManager` (`src/services/process-manager.ts`)**:
   - Spawns and manages dedicated `./mktview-agent` child processes using `child_process.spawn()`.
   - Maintains an in-memory status registry, PID tracking, memory consumption, uptime, and auto-restarts on unexpected crashes with exponential backoff (max 5 restarts).
   - Implements a 500-line ring-buffer log memory with automatic white-label sanitization.
   - Automatically restores active client agent processes on server startup (`restoreFromDb()`).
   - Implements simulated active process mode when testing without local compiled binaries.

2. **`ConfigGenerator` (`src/services/config-generator.ts`)**:
   - Generates client-specific `config.json` configurations.
   - Configures `api_base` for OpenRouter (`https://openrouter.ai/api/v1`) or OpenCode API.
   - Enforces workspace directory sandboxing (`data/tenants/{id}/workspace`) and command blacklisting.

3. **`Crypto` (`src/utils/crypto.ts`)**:
   - Encrypts LLM API keys at rest using **AES-256-GCM** with a 256-bit secret key.
   - Decrypted keys are injected exclusively into process environment variables during spawn and never returned in API payloads.

---

### 3. Frontend Applications

#### Client UI (`apps/tenant-ui`)
- **Dashboard (`/`)**: Prominent **"IA CONECTADA 🟢"** connection banner, quick action cards, service metrics (Online status, Model, Data Privacy encryption badge).
- **Interactive Chat (`/chat`)**: Terminal-style interactive stream with the client's agent instance.
- **Settings (`/settings`)**: Displays managed key notice (API Key input removed per business rule) and allows model selection.
- **Logs (`/logs`)**: Real-time stdout/stderr log stream viewer with copy functionality.
- **Login (`/login`)**: Standalone, 10/10 dark obsidian login page with role selection tabs and client account dropdown.

#### Admin Console (`apps/admin-ui`)
- **Overview (`/`)**: Owner KPI cards (Total Clients, Active Agents, Host CPU %, RAM MB), quick client table snapshot, system diagnostics.
- **Gestión de Clientes (`/tenants`)**: Sortable client control table with inline `Start`, `Stop`, `Restart`, `Delete` actions and a **"Provision New Client"** modal form where Admin sets the client's OpenRouter / OpenCode API Key.
- **Client Inspector (`/tenants/[id]`)**: PID, uptime, memory, restart history, and live agent log stream.
- **Usage Metrics (`/usage`)**: Per-client API call volume, token counts, and estimated cost.
- **Revenue Estimator (`/billing`)**: Projected subscription revenue vs provider API expenses.
- **Server Health (`/system`)**: VPS host machine hardware diagnostics (CPU, RAM, Disk).
- **Login (`/login`)**: Standalone dark login page with demo credentials info box.

---

## ✅ WHAT TO DO vs. ❌ WHAT NOT TO DO

### ✅ WHAT TO DO
1. **Always use process-per-client execution** for 1–50 active clients to minimize RAM usage.
2. **Keep API keys encrypted at rest** with AES-256-GCM and inject them only via environment variables.
3. **Enforce white-labeling** across all UIs and log outputs.
4. **Use OpenRouter or OpenCode API** for LLM engine connections.
5. **Static export frontends** using `output: 'export'` in Next.js to eliminate frontend Node.js RAM usage.
6. **Maintain SQLite DB** via Prisma for single-file, zero-maintenance database storage.

### ❌ WHAT NOT TO DO
1. **DO NOT** expose API key input fields in the Client UI.
2. **DO NOT** display third-party engine names (e.g. PicoClaw) to end clients.
3. **DO NOT** spin up a separate Docker container per client for MVP (causes excessive RAM overhead on low-cost VPSs).
4. **DO NOT** return decrypted API keys in GET API endpoints or client UI components.
5. **DO NOT** use complex cloud integrations (no Stripe, Cloudflare, or complex auth providers needed for MVP launch).

---

## 🛠️ Operational Playbook & Commands

### Database Commands
```bash
# Generate Prisma client
npm run prisma:generate --workspace=apps/api

# Run migrations
npm run prisma:migrate --workspace=apps/api

# Seed database with sample clients
npm run prisma:seed --workspace=apps/api
```

### Build & Dev Commands
```bash
# Build full monorepo
npm run build

# Start dev stack
npm run dev           # API (Port 3001)
npm run dev:tenant-ui # Client UI (Port 3002)
npm run dev:admin-ui  # Admin UI (Port 3003)
```

---

## 🚀 Production Deployment (Hetzner / DigitalOcean VPS)

1. Provision VPS (Ubuntu 22.04 LTS, 2GB–4GB RAM, $4–$10/mo).
2. Execute setup script on the server:
   ```bash
   bash infra/setup-vps.sh
   ```
3. Deploy application stack:
   ```bash
   bash infra/deploy.sh
   ```
4. Point custom domain DNS records (`api.yourdomain.com`, `app.yourdomain.com`, `admin.yourdomain.com`) to the server IP and configure SSL with Certbot:
   ```bash
   sudo certbot --nginx -d app.yourdomain.com -d admin.yourdomain.com -d api.yourdomain.com
   ```
