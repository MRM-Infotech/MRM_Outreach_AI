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
  DATABASE_URL_UNPOOLED: optionalNonEmptyString,
  DIRECT_URL: optionalNonEmptyString,
  REDIS_URL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z
      .string()
      .trim()
      .refine(
        (val) => val.startsWith('redis://') || val.startsWith('rediss://'),
        { message: 'REDIS_URL must start with redis:// or rediss://' },
      )
      .default('redis://localhost:6379'),
  ),
  JWT_SECRET: optionalNonEmptyString,
  JWT_EXPIRATION: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().default('7d'),
  ),
  ENCRYPTION_KEY: optionalNonEmptyString,
  GEMINI_API_KEY: optionalNonEmptyString,
  GOOGLE_PLACES_API_KEY: optionalNonEmptyString,
  LLM_PROVIDER: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.enum(['gemini']).default('gemini'),
  ),
  LLM_MODEL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().min(1).default('gemini-3-flash-preview'),
  ),
  AWS_ACCESS_KEY_ID: optionalNonEmptyString,
  AWS_SECRET_ACCESS_KEY: optionalNonEmptyString,
  AWS_REGION: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().default('us-east-1'),
  ),
  SES_FROM_EMAIL: optionalNonEmptyString,
  AWS_SES_FROM_EMAIL: optionalNonEmptyString,
  API_PUBLIC_URL: optionalUrl,
  WORKER_URL: z.preprocess((val) => {
    if (typeof val !== 'string') return val;
    const trimmed = val.trim().replace(/\/$/, '');
    if (!trimmed) return undefined;
    return /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  }, z.string().url('WORKER_URL must be a valid URL or host:port').optional()),
  INTERNAL_WORKER_SECRET: optionalNonEmptyString,
  CORS_ORIGINS: optionalNonEmptyString,
  EXPORT_STORAGE_DIR: optionalNonEmptyString,
});

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): AppEnv {
  return envSchema.parse(config);
}
