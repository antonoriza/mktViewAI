import type { LLMModelOption } from "./types";

export const LLM_MODELS: LLMModelOption[] = [
  // OpenRouter API models
  { provider: "openrouter", model: "openrouter/auto", label: "OpenRouter Auto (Mejor Modelo Disponible)" },
  { provider: "openrouter", model: "openai/gpt-4o-mini", label: "OpenRouter - GPT-4o Mini" },
  { provider: "openrouter", model: "openai/gpt-4o", label: "OpenRouter - GPT-4o" },
  { provider: "openrouter", model: "anthropic/claude-3.5-sonnet", label: "OpenRouter - Claude 3.5 Sonnet" },
  { provider: "openrouter", model: "deepseek/deepseek-r1", label: "OpenRouter - DeepSeek R1" },
  { provider: "openrouter", model: "meta-llama/llama-3.3-70b-instruct", label: "OpenRouter - Llama 3.3 70B" },

  // OpenAI API models
  { provider: "openai", model: "gpt-4o-mini", label: "OpenAI - GPT-4o Mini" },
  { provider: "openai", model: "gpt-4o", label: "OpenAI - GPT-4o" },
  { provider: "openai", model: "gpt-4.1", label: "OpenAI - GPT-4.1" },

  // Anthropic API models
  { provider: "anthropic", model: "claude-3-5-sonnet-20241022", label: "Anthropic - Claude 3.5 Sonnet" },
  { provider: "anthropic", model: "claude-3-7-sonnet-20250219", label: "Anthropic - Claude 3.7 Sonnet" },
  { provider: "anthropic", model: "claude-3-5-haiku-20241022", label: "Anthropic - Claude 3.5 Haiku" },
];

export const DEFAULT_TENANT_CONFIG = {
  llmProvider: "openrouter" as const,
  llmModel: "openai/gpt-4o-mini",
  maxMemoryMb: 64,
};

export function formatUptime(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null || totalSeconds < 0) return "—";
  const s = Math.floor(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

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
