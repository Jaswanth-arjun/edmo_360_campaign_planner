import dotenv from 'dotenv';
import path from 'node:path';

// Load server/.env (or the working directory's .env) without overriding
// variables that were already provided by the host environment.
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function intFromEnv(name: string, fallback: number, min = 1): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < min) {
    throw new Error(`Environment variable ${name} must be an integer of at least ${min}.`);
  }
  return value;
}

function boolFromEnv(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(raw.trim().toLowerCase());
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProduction = nodeEnv === 'production';

export const env = {
  nodeEnv,
  isProduction,
  isTest: nodeEnv === 'test',
  port: intFromEnv('PORT', 4000),
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  sessionTtlDays: intFromEnv('SESSION_TTL_DAYS', 7),
  cookieSecure: boolFromEnv('COOKIE_SECURE', isProduction),
  cookieSameSite: (() => {
    const raw = (process.env.COOKIE_SAME_SITE ?? 'lax').toLowerCase();
    return raw === 'none' || raw === 'strict' ? raw : ('lax' as const);
  })() as 'lax' | 'strict' | 'none',
  serveClient: boolFromEnv('SERVE_CLIENT', false),
  clientDistPath: process.env.CLIENT_DIST_PATH ?? path.resolve(process.cwd(), '../client/dist'),
  generation: {
    provider:
      (process.env.GENERATION_PROVIDER ?? 'template').trim().toLowerCase() === 'llm'
        ? ('llm' as const)
        : ('template' as const),
    llmApiKey: process.env.LLM_API_KEY ?? '',
    llmModel: process.env.LLM_MODEL ?? '',
    llmBaseUrl: process.env.LLM_BASE_URL || 'https://api.openai.com/v1',
    llmTimeoutMs: intFromEnv('LLM_TIMEOUT_MS', 60_000),
    fallbackToTemplate: boolFromEnv('LLM_FALLBACK_TO_TEMPLATE', true),
  },
  loginRateLimit: {
    windowMs: 15 * 60 * 1000,
    maxAttempts: 10,
  },
} as const;

export type AppEnv = typeof env;
