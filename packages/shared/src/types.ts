// ─────────────────────────────────────────────────
// mktViewAI — Shared Core Domain Types
// ─────────────────────────────────────────────────

export type LLMProvider = 'openrouter' | 'openai' | 'anthropic';

export interface LLMModelOption {
  provider: LLMProvider;
  model: string;
  label: string;
}

export type ClientStatus = 'active' | 'stopped' | 'error';
export type UserRole = 'ADMIN' | 'CLIENT';

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  tenantId?: string | null;
  createdAt: string;
}

export interface ClientAccount {
  id: string;
  name: string;
  status: ClientStatus;
  llmProvider: LLMProvider;
  llmModel: string;
  llmApiKey: string; // Encrypted string at rest
  createdAt: string;
  updatedAt: string;
}

// Backwards compatibility alias
export type Tenant = ClientAccount;

export interface ProcessInfo {
  tenantId: string;
  pid: number | null;
  status: 'running' | 'stopped' | 'crashed';
  uptimeSeconds: number;
  memoryMb: number | null;
  restartCount: number;
  lastStarted: string | null;
  lastError: string | null;
}

export interface UsageMetric {
  id: string;
  tenantId: string;
  timestamp: string;
  requestCount: number;
  tokenCount: number;
  estimatedCostUsd: number;
}

export interface SystemStats {
  hostCpuPercent?: number;
  cpuUsagePercent?: number;
  hostMemoryMb?: number;
  memoryUsedMb?: number;
  memoryTotalMb?: number;
  freeMemoryMb?: number;
  totalMemoryMb?: number;
  uptimeSeconds: number;
  activeTenantsCount?: number;
  totalTenantsCount?: number;
  activeProcesses?: number;
  platformUptimeSeconds?: number;
  architecture?: string;
  platform: string;
  hostname?: string;
  cpuCount?: number;
  diskUsedGb?: number;
  diskTotalGb?: number;
  agentEngineVersion?: string;
  picoClawVersion?: string;
}

export type SystemHealth = SystemStats;

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AuthResponse {
  user: UserAccount;
  token: string;
  client?: ClientAccount;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
}

export interface ChatResponse {
  reply: string;
  tokensUsed: number;
  promptTokens: number;
  completionTokens: number;
  provider: LLMProvider;
  model: string;
}

export interface TenantConnectivity {
  connected: boolean;
  checkedAt: string;
  error?: string | null;
}
