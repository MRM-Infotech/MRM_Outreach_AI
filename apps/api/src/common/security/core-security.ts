import { NestExpressApplication } from '@nestjs/platform-express';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

export function applyCoreSecurity(app: NestExpressApplication): void {
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false, // Set strict CSP on Next.js frontend
      hsts: { maxAge: 31536000, includeSubDomains: true },
    }),
  );

  // Explicit allowlist CORS (never wildcard with credentials)
  const allowedOrigins = [
    ...(process.env.CORS_ORIGINS ?? 'http://localhost:3000').split(','),
    process.env.FRONTEND_URL ?? '',
  ]
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter((o) => Boolean(o) && o !== '*');

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ''))) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'X-Idempotency-Key',
      'X-CSRF-Token',
      'X-Request-Id',
    ],
    exposedHeaders: ['X-Request-Id'],
  });

  // Request size caps (NestJS initialized with bodyParser: false; accept text/plain for AWS SNS)
  app.use(express.json({ limit: '200kb', type: ['application/json', 'text/plain'] }));
  app.use(express.urlencoded({ extended: false, limit: '200kb' }));

  // Auth rate limiter (brute-force protection)
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Try again later.' },
  });

  // General API rate limiter
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded.' },
  });

  app.use('/api/auth', authLimiter);
  app.use('/api', apiLimiter);
}
