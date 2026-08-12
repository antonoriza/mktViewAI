import type { LLMModelOption } from "./types";

export const LLM_MODELS: LLMModelOption[] = [
  // OpenRouter API models
  { provider: "openrouter", model: "auto", label: "OpenRouter Auto (Mejor Modelo Disponible)" },
  { provider: "openrouter", model: "openai/gpt-4o-mini", label: "OpenRouter - GPT-4o Mini" },
  { provider: "openrouter", model: "openai/gpt-4o", label: "OpenRouter - GPT-4o" },
  { provider: "openrouter", model: "anthropic/claude-3.5-sonnet", label: "OpenRouter - Claude 3.5 Sonnet" },
  { provider: "openrouter", model: "deepseek/deepseek-r1", label: "OpenRouter - DeepSeek R1" },
  { provider: "openrouter", model: "meta-llama/llama-3.3-70b-instruct", label: "OpenRouter - Llama 3.3 70B" },

  // OpenCode API models
  { provider: "opencode", model: "opencode-v1", label: "OpenCode API - Modelo Estándar" },
  { provider: "opencode", model: "opencode-fast", label: "OpenCode API - Modelo Rápido" },
];

export const DEFAULT_TENANT_CONFIG = {
  llmProvider: "openrouter" as const,
  llmModel: "openai/gpt-4o-mini",
  maxMemoryMb: 64,
};

export const PROCESS_LIMITS = {
  maxRestarts: 5,
  restartBackoffMs: 5_000,
  healthCheckIntervalMs: 30_000,
  usageSnapshotIntervalMs: 60_000,
};

export const API_LIMITS = {
  maxTenantsPerPlatform: 50,
  rateLimitPerMinute: 60,
};
