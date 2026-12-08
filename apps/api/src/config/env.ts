import { z } from 'zod';

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().url().optional(),
);

const optionalStrongSecret = (name: string) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z
      .string()
      .trim()
      .min(32, `${name} must be at least 32 characters`)
      .optional(),
  );

const positiveIntWithDefault = (fallback: number, max = 10000) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.coerce.number().int().min(1).max(max).default(fallback),
  );

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    REQUEST_TIMEOUT_MS: positiveIntWithDefault(30000, 300000),

    // Database (pooled DATABASE_URL for app, DIRECT_URL for migrations)
    DATABASE_URL: optionalNonEmptyString,
    DATABASE_URL_UNPOOLED: optionalNonEmptyString,
    DIRECT_URL: optionalNonEmptyString,

    // Redis & Queue Concurrency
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
    RATE_LIMIT_GLOBAL_MAX: positiveIntWithDefault(120, 10000),
    RATE_LIMIT_AUTH_MAX: positiveIntWithDefault(20, 1000),
    QUEUE_CONCURRENCY_DEFAULT: positiveIntWithDefault(2, 50),
    QUEUE_CONCURRENCY_DISCOVERY: positiveIntWithDefault(2, 50),
    QUEUE_CONCURRENCY_AUDIT: positiveIntWithDefault(2, 50),
    QUEUE_CONCURRENCY_ENRICHMENT: positiveIntWithDefault(2, 50),
    QUEUE_CONCURRENCY_EMAIL_VALIDATION: positiveIntWithDefault(4, 50),
    QUEUE_CONCURRENCY_EXPORTS: positiveIntWithDefault(2, 50),
    QUEUE_CONCURRENCY_AGENT: positiveIntWithDefault(2, 50),
    QUEUE_CONCURRENCY_OUTREACH: positiveIntWithDefault(1, 50),

    // Auth, Cookies & Secrets (min 32 chars when set; required outside test)
    JWT_SECRET: optionalStrongSecret('JWT_SECRET'),
    ACCESS_TOKEN_TTL: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.string().trim().min(2).default('15m'),
    ),
    REFRESH_TOKEN_TTL: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.string().trim().min(2).default('7d'),
    ),
    ENCRYPTION_KEY: optionalStrongSecret('ENCRYPTION_KEY'),
    UNSUBSCRIBE_HMAC_SECRET: optionalStrongSecret('UNSUBSCRIBE_HMAC_SECRET'),
    COOKIE_DOMAIN: optionalNonEmptyString,

    // AI, Places & Optional Email Verifier
    GEMINI_API_KEY: optionalNonEmptyString,
    GOOGLE_PLACES_API_KEY: optionalNonEmptyString,
    VERIFIER_API_KEY: optionalNonEmptyString,
    LLM_PROVIDER: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.enum(['gemini']).default('gemini'),
    ),
    LLM_MODEL: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.string().trim().min(1).default('gemini-2.5-flash'),
    ),

    // Email (Amazon SES & SNS Webhooks)
    AWS_ACCESS_KEY_ID: optionalNonEmptyString,
    AWS_SECRET_ACCESS_KEY: optionalNonEmptyString,
    AWS_REGION: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.string().trim().default('us-east-1'),
    ),
    SES_FROM_EMAIL: optionalNonEmptyString,
    AWS_SES_FROM_EMAIL: optionalNonEmptyString,
    SES_CONFIGURATION_SET: optionalNonEmptyString,
    SNS_TOPIC_ARN_ALLOWLIST: optionalNonEmptyString,

    // Public URLs & CORS
    API_PUBLIC_URL: optionalUrl,
    CORS_ORIGINS: z
      .preprocess(
        (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
        z.string().trim().default('http://localhost:3000'),
      )
      .refine(
        (val) =>
          val
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
            .every((o) => o !== '*' && /^https?:\/\//i.test(o)),
        {
          message:
            'CORS_ORIGINS must be a comma-separated list of explicit http(s) origins (wildcard "*" is forbidden)',
        },
      ),

    // Python Worker
    WORKER_URL: z.preprocess((val) => {
      if (typeof val !== 'string' || val.trim() === '') return 'http://127.0.0.1:8001';
      const trimmed = val.trim().replace(/\/$/, '');
      return /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
    }, z.string().url('WORKER_URL must be a valid URL or host:port')),
    WORKER_SHARED_SECRET: optionalStrongSecret('WORKER_SHARED_SECRET'),
    INTERNAL_WORKER_SECRET: optionalStrongSecret('INTERNAL_WORKER_SECRET'),

    // Storage
    STORAGE_PATH: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z.string().trim().default('./storage/exports'),
    ),
    EXPORT_STORAGE_DIR: optionalNonEmptyString,
  })
  .superRefine((data, ctx) => {
    const isTest = data.NODE_ENV === 'test';
    const isProd = data.NODE_ENV === 'production';

    if (!isTest && !data.DATABASE_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DATABASE_URL'],
        message: 'DATABASE_URL is required outside test mode',
      });
    }

    if (!isTest && !data.JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET is required and must be at least 32 characters',
      });
    }

    if (!isTest && !data.ENCRYPTION_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ENCRYPTION_KEY'],
        message: 'ENCRYPTION_KEY is required and must be at least 32 characters',
      });
    }

    if (!isTest && !data.WORKER_SHARED_SECRET && !data.INTERNAL_WORKER_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['WORKER_SHARED_SECRET'],
        message: 'WORKER_SHARED_SECRET is required and must be at least 32 characters',
      });
    }

    if (isProd && !data.UNSUBSCRIBE_HMAC_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['UNSUBSCRIBE_HMAC_SECRET'],
        message: 'UNSUBSCRIBE_HMAC_SECRET is required in production (min 32 chars)',
      });
    }

    if (isProd && !data.API_PUBLIC_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['API_PUBLIC_URL'],
        message: 'API_PUBLIC_URL is required in production',
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): AppEnv {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    // Format clearly using ONLY variable names and messages — NEVER print raw values
    const lines = result.error.issues.map((issue) => {
      const key = issue.path.join('.') || 'ENV';
      return `  - ${key}: ${issue.message}`;
    });
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  return result.data;
}
