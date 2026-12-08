import pino, { type DestinationStream, type Logger } from 'pino';

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const SENSITIVE_QUERY_PATTERN = /([?&](?:token|access_token|refresh_token|secret|key|password|email)=)[^&\s]*/gi;
const BEARER_PATTERN = /(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi;

export const REDACTED_KEYS = [
  'authorization',
  'cookie',
  'set-cookie',
  'x-worker-secret',
  'password',
  'passwordHash',
  'passwordEncrypted',
  'credentialsEncrypted',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'apiKey',
  'jwtSecret',
  'encryptionKey',
  'email',
  'businessEmail',
  'normalizedEmail',
] as const;

const REDACTED_KEY_SET = new Set<string>(REDACTED_KEYS.map((k) => k.toLowerCase()));

export function redactSensitiveString(input: string): string {
  return input
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(SENSITIVE_QUERY_PATTERN, '$1[REDACTED]')
    .replace(BEARER_PATTERN, '$1[REDACTED]');
}

export function stripQueryString(url: string): string {
  const idx = url.indexOf('?');
  return idx === -1 ? url : url.slice(0, idx);
}

export function sanitizeLogValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactSensitiveString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactSensitiveString(value.message),
      ...(process.env.NODE_ENV !== 'production' && value.stack
        ? { stack: redactSensitiveString(value.stack) }
        : {}),
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEY_SET.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeLogValue(val, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

export function createAppLogger(destination?: DestinationStream): Logger {
  const options: pino.LoggerOptions = {
    level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'info' : 'info'),
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.headers["x-worker-secret"]',
        'headers.authorization',
        'headers.cookie',
        'headers["x-worker-secret"]',
        'password',
        '*.password',
        '*.passwordHash',
        'token',
        '*.token',
        'accessToken',
        '*.accessToken',
        'refreshToken',
        '*.refreshToken',
        'secret',
        '*.secret',
        'apiKey',
        '*.apiKey',
        'email',
        '*.email',
      ],
      censor: '[REDACTED]',
    },
    hooks: {
      logMethod(inputArgs, method) {
        const sanitized = inputArgs.map((arg) => sanitizeLogValue(arg));
        return method.apply(this, sanitized as Parameters<typeof method>);
      },
    },
    base: {
      service: 'mrm-outreach-api',
    },
  };

  return destination ? pino(options, destination) : pino(options);
}

export const appLogger: Logger = createAppLogger();
