import { z } from 'zod';

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().url().optional(),
);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: optionalNonEmptyString,
  DIRECT_URL: optionalNonEmptyString,
  REDIS_URL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().default('redis://localhost:6379'),
  ),
  JWT_SECRET: optionalNonEmptyString,
  ENCRYPTION_KEY: optionalNonEmptyString,
  GEMINI_API_KEY: optionalNonEmptyString,
  GOOGLE_PLACES_API_KEY: optionalNonEmptyString,
  LLM_PROVIDER: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.enum(['gemini']).default('gemini'),
  ),
  LLM_MODEL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().min(1).default('gemini-2.5-flash'),
  ),
  WORKER_URL: optionalUrl,
  INTERNAL_WORKER_SECRET: optionalNonEmptyString,
  CORS_ORIGINS: optionalNonEmptyString,
  EXPORT_STORAGE_DIR: optionalNonEmptyString,
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): AppEnv {
  return envSchema.parse(config);
}
