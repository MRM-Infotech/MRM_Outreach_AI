import { NestExpressApplication } from '@nestjs/platform-express';
import express, { type NextFunction, type Response } from 'express';
import helmet from 'helmet';
import rateLimit, { MemoryStore, type Store, type IncrementResponse, type Options } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import IORedis from 'ioredis';
import { requestIdMiddleware, type RequestWithId } from '../middleware/request-id.middleware';
import { appLogger } from '../logging/logger';

export interface CoreSecurityOptions {
  /** Override rate limit thresholds (useful in unit tests). */
  globalMax?: number;
  authMax?: number;
  /** Disable Redis store for isolated unit tests. */
  useRedisStore?: boolean;
  /** Request timeout in ms (defaults to REQUEST_TIMEOUT_MS or 30000). */
  requestTimeoutMs?: number;
}

export function parseAllowedCorsOrigins(raw?: string): string[] {
  return (raw ?? process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter((o) => Boolean(o) && o !== '*' && /^https?:\/\//i.test(o));
}

/**
 * Resilient rate-limit store: uses RedisStore once Redis is connected,
 * and falls back gracefully to MemoryStore when Redis is offline (zero startup crashes).
 */
class ResilientRedisRateLimitStore implements Store {
  private readonly fallback = new MemoryStore();
  private redisStore: RedisStore | null = null;
  private optionsRef: Options | null = null;

  constructor(public readonly prefix: string, redisUrl: string) {
    const isTls = redisUrl.startsWith('rediss://');
    const client = new IORedis(redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      lazyConnect: true,
      connectTimeout: 2000,
      ...(isTls ? { tls: { rejectUnauthorized: true } } : {}),
    });

    client.on('error', () => {
      // Non-fatal: stays on fallback store while Redis is offline
    });

    client
      .connect()
      .then(() => {
        const store = new RedisStore({
          prefix: `mrm:rl:${this.prefix}:`,
          sendCommand: (...args: string[]) =>
            client.call(args[0], ...args.slice(1)) as Promise<any>,
        });
        if (this.optionsRef) {
          store.init(this.optionsRef);
        }
        this.redisStore = store;
      })
      .catch(() => {
        client.disconnect();
      });
  }

  init(options: Options): void {
    this.optionsRef = options;
    this.fallback.init(options);
    this.redisStore?.init(options);
  }

  async increment(key: string): Promise<IncrementResponse> {
    if (this.redisStore) {
      try {
        return await this.redisStore.increment(key);
      } catch {
        // Fall through to memory store
      }
    }
    return this.fallback.increment(key);
  }

  async decrement(key: string): Promise<void> {
    if (this.redisStore) {
      try {
        await this.redisStore.decrement(key);
        return;
      } catch {
        // Fall through to memory store
      }
    }
    await this.fallback.decrement(key);
  }

  async resetKey(key: string): Promise<void> {
    if (this.redisStore) {
      try {
        await this.redisStore.resetKey(key);
        return;
      } catch {
        // Fall through to memory store
      }
    }
    await this.fallback.resetKey(key);
  }
}

function createOptionalRedisRateLimitStore(prefix: string): Store | undefined {
  if (process.env.NODE_ENV === 'test' || !process.env.REDIS_URL) {
    return undefined;
  }

  try {
    return new ResilientRedisRateLimitStore(prefix, process.env.REDIS_URL);
  } catch (err) {
    appLogger.warn({ err }, 'Falling back to in-memory rate limit store');
    return undefined;
  }
}

export function applyCoreSecurity(
  app: NestExpressApplication,
  options: CoreSecurityOptions = {},
): void {
  // 1. Hide Express fingerprint
  app.disable('x-powered-by');

  // 2. Trust exactly 1 reverse proxy hop (Render / Nginx / Cloudflare) so req.ip
  //    and express-rate-limit key off the true client IP rather than the proxy IP.
  app.set('trust proxy', 1);

  // 3. Assign X-Request-Id and redacted Pino request logging
  app.use(requestIdMiddleware);

  // 4. Helmet security headers (strict API CSP + HSTS + noSniff + DENY framing)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
        },
      },
      hsts: { maxAge: 31536000, includeSubDomains: true },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  // 5. Explicit allow-list CORS (never wildcard with credentials)
  const allowedOrigins = parseAllowedCorsOrigins();

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.trim().replace(/\/$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Idempotency-Key', 'X-Request-Id'],
  });

  // 6. Request size caps (NestJS initialized with bodyParser: false; accept text/plain for AWS SNS)
  app.use(express.json({ limit: '200kb', type: ['application/json', 'text/plain'] }));
  app.use(express.urlencoded({ extended: false, limit: '200kb' }));

  // 7. Request timeout guard
  const timeoutMs =
    options.requestTimeoutMs ??
    (Number(process.env.REQUEST_TIMEOUT_MS) || 30000);

  app.use((req: RequestWithId, res: Response, next: NextFunction) => {
    res.setTimeout(timeoutMs, () => {
      if (!res.headersSent) {
        res.status(408).json({
          statusCode: 408,
          requestId: req.requestId ?? 'unknown',
          timestamp: new Date().toISOString(),
          error: 'Request timeout',
        });
      }
    });
    next();
  });

  // 8. Rate limiters: global + stricter auth scaffold (Redis-backed when available)
  const useRedis = options.useRedisStore ?? process.env.NODE_ENV !== 'test';
  const authMax = options.authMax ?? (Number(process.env.RATE_LIMIT_AUTH_MAX) || 20);
  const globalMax = options.globalMax ?? (Number(process.env.RATE_LIMIT_GLOBAL_MAX) || 120);

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: authMax,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    ...(useRedis ? { store: createOptionalRedisRateLimitStore('auth') } : {}),
    message: { error: 'Too many authentication attempts. Try again later.' },
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: globalMax,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    ...(useRedis ? { store: createOptionalRedisRateLimitStore('global') } : {}),
    message: { error: 'Rate limit exceeded.' },
  });

  app.use('/api/auth', authLimiter);
  app.use('/api', apiLimiter);
}
