import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });
dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().default('file:./data/mktviewai.db'),
  API_PORT: z.coerce.number().default(3001),
  API_HOST: z.string().default('0.0.0.0'),
  ENCRYPTION_KEY: z
    .string()
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  AGENT_BINARY_PATH: z.string().default('../../mktview-agent'),
  PICOCLAW_BINARY_PATH: z.string().default('../../mktview-agent'),
  TENANT_DATA_DIR: z.string().default('./data/tenants'),
  TOKEN_TTL_DAYS: z.coerce.number().default(7),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3002,http://localhost:3003,http://127.0.0.1:3002,http://127.0.0.1:3003'),
  SEED_OWNER_EMAIL: z.string().default('admin@mktview.ai'),
  SEED_OWNER_PASSWORD: z.string().default('mktview-owner-2026'),
  SEED_OWNER_NAME: z.string().default('Platform Administrator'),
  SEED_CLIENT_EMAIL: z.string().default('cliente@mktview.ai'),
  SEED_CLIENT_PASSWORD: z.string().default('mktview-client-2026'),
  SEED_CLIENT_NAME: z.string().default('Cliente Demo'),
  SEED_CLIENT_PROVIDER: z.enum(['openrouter', 'openai', 'anthropic']).default('openrouter'),
  SEED_CLIENT_MODEL: z.string().default('openai/gpt-4o-mini'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Invalid environment variables:', _env.error.format());
  process.exit(1);
}

export const config = _env.data;
