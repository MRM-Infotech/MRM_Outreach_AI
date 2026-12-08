import { z } from 'zod';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z
    .string()
    .trim()
    .url('NEXT_PUBLIC_API_URL must be a valid URL')
    .refine(
      (val) => {
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'NEXT_PUBLIC_API_URL must use http:// or https://' },
    )
    .default('http://localhost:3001/api'),
  NEXT_PUBLIC_USE_MOCKS: z.enum(['true', 'false']).default('false'),
  NEXT_PUBLIC_ENABLE_DEMO_FIXTURES: z.enum(['true', 'false']).default('false'),
  NEXT_PUBLIC_BUSINESS_NAME: z.string().trim().default('MRM Infotech'),
  NEXT_PUBLIC_BUSINESS_ADDRESS: z
    .string()
    .trim()
    .default('House 14, Road 27, Dhanmondi, Dhaka 1209, Bangladesh'),
  NEXT_PUBLIC_CONTACT_EMAIL: z.string().trim().default('support@mrminfotech.com'),
  NEXT_PUBLIC_CONTACT_PHONE: z.string().trim().default('+880 1711-000000'),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().trim().default(''),
});

const parsedEnv = publicEnvSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || undefined,
  NEXT_PUBLIC_USE_MOCKS: process.env.NEXT_PUBLIC_USE_MOCKS === 'true' ? 'true' : 'false',
  NEXT_PUBLIC_ENABLE_DEMO_FIXTURES:
    process.env.NEXT_PUBLIC_ENABLE_DEMO_FIXTURES === 'true' ? 'true' : 'false',
  NEXT_PUBLIC_BUSINESS_NAME: process.env.NEXT_PUBLIC_BUSINESS_NAME || undefined,
  NEXT_PUBLIC_BUSINESS_ADDRESS: process.env.NEXT_PUBLIC_BUSINESS_ADDRESS || undefined,
  NEXT_PUBLIC_CONTACT_EMAIL: process.env.NEXT_PUBLIC_CONTACT_EMAIL || undefined,
  NEXT_PUBLIC_CONTACT_PHONE: process.env.NEXT_PUBLIC_CONTACT_PHONE || undefined,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
});

if (!parsedEnv.success) {
  throw new Error(
    `Invalid frontend environment: ${parsedEnv.error.issues.map((i) => i.message).join('; ')}`,
  );
}

const validatedEnv = parsedEnv.data;

const rawApiUrl = validatedEnv.NEXT_PUBLIC_API_URL.replace(/\/+$/, '');
export const API_BASE_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

export const PUBLIC_BUSINESS_CONFIG = {
  name: validatedEnv.NEXT_PUBLIC_BUSINESS_NAME,
  address: validatedEnv.NEXT_PUBLIC_BUSINESS_ADDRESS,
  email: validatedEnv.NEXT_PUBLIC_CONTACT_EMAIL,
  phone: validatedEnv.NEXT_PUBLIC_CONTACT_PHONE,
  turnstileSiteKey: validatedEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
} as const;

/**
 * MSW mocks are strictly disabled in production builds.
 */
export function isMocksEnabled(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  return validatedEnv.NEXT_PUBLIC_USE_MOCKS === 'true';
}

/**
 * Dev-only fixture flag (blocked in production builds).
 */
export function isDemoFixturesEnabled(): boolean {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  return (
    validatedEnv.NEXT_PUBLIC_ENABLE_DEMO_FIXTURES === 'true' ||
    validatedEnv.NEXT_PUBLIC_USE_MOCKS === 'true'
  );
}
