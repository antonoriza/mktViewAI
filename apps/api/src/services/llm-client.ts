import type { LLMProvider } from '@mktviewai/shared';
import { logger } from '../utils/logger.js';

export interface LLMUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  costUsd: number;
}

export interface LLMChatResult {
  reply: string;
  usage: LLMUsage;
}

export interface LLMProviderConfig {
  provider: LLMProvider;
  model: string;
  apiKey: string;
  message: string;
  systemPrompt?: string;
  maxTokens?: number;
  timeoutMs?: number;
}

// USD per 1M tokens, indexed by model id. Covers all models offered in the UI
// plus common OpenRouter routing models. Unknown models fall back to a
// conservative default documented in the pricing table.
const PRICING: Record<string, { input: number; output: number }> = {
  'openai/gpt-4o-mini': { input: 0.15, output: 0.6 },
  'openai/gpt-4o': { input: 2.5, output: 10 },
  'openai/gpt-4.1': { input: 2, output: 8 },
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4o': { input: 2.5, output: 10 },
  'gpt-4.1': { input: 2, output: 8 },
  'anthropic/claude-3.5-sonnet': { input: 3, output: 15 },
  'anthropic/claude-3-7-sonnet-20250219': { input: 3, output: 15 },
  'anthropic/claude-3-5-sonnet-20241022': { input: 3, output: 15 },
  'anthropic/claude-3-5-haiku-20241022': { input: 0.8, output: 4 },
  'deepseek/deepseek-r1': { input: 0.55, output: 2.19 },
  'meta-llama/llama-3.3-70b-instruct': { input: 0.24, output: 0.48 },
  'openrouter/auto': { input: 0.75, output: 2.5 },
  // Conservative default for unlisted models (mid-range pricing)
  '*': { input: 0.5, output: 1.5 },
};

function priceFor(model: string): { input: number; output: number } {
  return PRICING[model] ?? PRICING['*'];
}

function estimateCost(model: string, promptTokens: number, completionTokens: number): number {
  const p = priceFor(model);
  return (promptTokens / 1_000_000) * p.input + (completionTokens / 1_000_000) * p.output;
}

function friendlyError(status: number, detail: string): Error {
  const message = `El proveedor de IA respondió con error HTTP ${status}: ${detail.slice(0, 300)}`;
  if (status === 401 || status === 403) {
    return new Error('La API Key del proveedor es inválida o no tiene permisos. Verifica la clave en la consola de administración.');
  }
  if (status === 429) {
    return new Error('El proveedor de IA reporta exceso de solicitudes (rate limit). Intenta nuevamente en un momento.');
  }
  return new Error(message);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('El proveedor de IA tardó demasiado en responder. Intenta nuevamente.');
    }
    throw new Error(`No se pudo conectar con el proveedor de IA: ${err?.message || 'error de red'}`);
  } finally {
    clearTimeout(timer);
  }
}

export async function chatWithLLM(cfg: LLMProviderConfig): Promise<LLMChatResult> {
  if (!cfg.apiKey || cfg.apiKey.trim().length === 0) {
    throw new Error('La API Key de este cliente no está configurada. El administrador debe ingresarla desde la consola.');
  }

  const timeoutMs = cfg.timeoutMs ?? 60_000;
  const maxTokens = cfg.maxTokens ?? 1024;
  const systemPrompt = cfg.systemPrompt ?? 'Eres un asistente virtual profesional. Responde en el idioma del usuario, de forma clara y concisa.';

  switch (cfg.provider) {
    case 'openrouter': {
      const res = await fetchWithTimeout(
        'https://openrouter.ai/api/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            model: cfg.model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: cfg.message },
            ],
            max_tokens: maxTokens,
          }),
        },
        timeoutMs
      );

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw friendlyError(res.status, body?.error?.message || JSON.stringify(body).slice(0, 300));
      }

      const reply = body?.choices?.[0]?.message?.content?.trim();
      if (!reply) throw new Error('El proveedor de IA devolvió una respuesta vacía.');
      const usage = body?.usage ?? {};
      const promptTokens = usage.prompt_tokens ?? 0;
      const completionTokens = usage.completion_tokens ?? 0;

      return {
        reply,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
          costUsd: estimateCost(cfg.model, promptTokens, completionTokens),
        },
      };
    }

    case 'openai': {
      const res = await fetchWithTimeout(
        'https://api.openai.com/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            model: cfg.model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: cfg.message },
            ],
            max_tokens: maxTokens,
          }),
        },
        timeoutMs
      );

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw friendlyError(res.status, body?.error?.message || JSON.stringify(body).slice(0, 300));
      }

      const reply = body?.choices?.[0]?.message?.content?.trim();
      if (!reply) throw new Error('El proveedor de IA devolvió una respuesta vacía.');
      const usage = body?.usage ?? {};
      const promptTokens = usage.prompt_tokens ?? 0;
      const completionTokens = usage.completion_tokens ?? 0;

      return {
        reply,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
          costUsd: estimateCost(cfg.model, promptTokens, completionTokens),
        },
      };
    }

    case 'anthropic': {
      const res = await fetchWithTimeout(
        'https://api.anthropic.com/v1/messages',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': cfg.apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: cfg.model,
            max_tokens: maxTokens,
            system: systemPrompt,
            messages: [{ role: 'user', content: cfg.message }],
          }),
        },
        timeoutMs
      );

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw friendlyError(res.status, body?.error?.message || JSON.stringify(body).slice(0, 300));
      }

      const reply = (body?.content ?? [])
        .filter((block: any) => block?.type === 'text')
        .map((block: any) => block.text)
        .join('\n')
        .trim();
      if (!reply) throw new Error('El proveedor de IA devolvió una respuesta vacía.');
      const usage = body?.usage ?? {};
      const promptTokens = usage.input_tokens ?? 0;
      const completionTokens = usage.output_tokens ?? 0;

      return {
        reply,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
          costUsd: estimateCost(cfg.model, promptTokens, completionTokens),
        },
      };
    }

    default:
      throw new Error(`Proveedor de IA no soportado: ${cfg.provider}`);
  }
}

/**
 * Cheap connectivity ping: validates that the tenant's API key works against
 * the provider. Results are cached per tenant for connectivityCacheMs.
 */
export class LLMConnectivityChecker {
  private cache = new Map<string, { connected: boolean; checkedAt: string; error: string | null }>();
  private inFlight = new Map<string, Promise<{ connected: boolean; checkedAt: string; error: string | null }>>();

  constructor(private cacheMs = 60_000) {}

  public async check(tenant: { id: string; llmApiKey: string; llmProvider: LLMProvider; llmModel: string }): Promise<{
    connected: boolean;
    checkedAt: string;
    error: string | null;
  }> {
    const cached = this.cache.get(tenant.id);
    if (cached && Date.now() - new Date(cached.checkedAt).getTime() < this.cacheMs) {
      return cached;
    }

    const pending = this.inFlight.get(tenant.id);
    if (pending) return pending;

    const promise = this.ping(tenant).finally(() => this.inFlight.delete(tenant.id));
    this.inFlight.set(tenant.id, promise);
    return promise;
  }

  private async ping(tenant: {
    id: string;
    llmApiKey: string;
    llmProvider: LLMProvider;
  }): Promise<{ connected: boolean; checkedAt: string; error: string | null }> {
    let apiKey = '';
    try {
      const { decrypt } = await import('../utils/crypto.js');
      const { config } = await import('../config.js');
      apiKey = decrypt(tenant.llmApiKey, config.ENCRYPTION_KEY);
    } catch {
      apiKey = tenant.llmApiKey;
    }

    const result = { connected: false, checkedAt: new Date().toISOString(), error: null as string | null };

    if (!apiKey || apiKey.trim().length === 0) {
      result.error = 'La API Key de este cliente no está configurada.';
      this.cache.set(tenant.id, result);
      return result;
    }

    try {
      const url =
        tenant.llmProvider === 'openrouter'
          ? 'https://openrouter.ai/api/v1/models'
          : tenant.llmProvider === 'openai'
            ? 'https://api.openai.com/v1/models'
            : 'https://api.anthropic.com/v1/models';

      const headers: Record<string, string> =
        tenant.llmProvider === 'anthropic'
          ? { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
          : { Authorization: `Bearer ${apiKey}` };

      const res = await fetchWithTimeout(url, { method: 'GET', headers }, 6_000);
      if (res.ok) {
        result.connected = true;
      } else {
        result.error =
          res.status === 401 || res.status === 403
            ? 'La API Key del proveedor es inválida o fue revocada.'
            : `El proveedor respondió con error HTTP ${res.status}.`;
      }
    } catch (err: any) {
      result.error = err?.message || 'No se pudo contactar al proveedor de IA.';
    }

    this.cache.set(tenant.id, result);
    logger.debug({ tenantId: tenant.id, ...result }, 'LLM connectivity check');
    return result;
  }
}