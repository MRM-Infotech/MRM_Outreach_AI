import * as crypto from 'crypto';
import type { CookieOptions, NextFunction, Request, Response } from 'express';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ORIGIN_EXEMPT_PREFIXES = ['/api/webhooks/ses', '/api/public/unsubscribe'];
const CSRF_EXEMPT_PREFIXES = [
  '/api/webhooks/ses',
  '/api/public/',
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/logout',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
];

export const ACCESS_COOKIE_NAME = 'access_token';
export const CSRF_COOKIE_NAME = 'csrf_token';

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function extractCookieValue(
  cookieHeader: string | undefined,
  cookieName: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    if (pair.slice(0, idx).trim() === cookieName) {
      const value = pair.slice(idx + 1).trim();
      return value ? decodeURIComponent(value) : undefined;
    }
  }
  return undefined;
}

export function getAuthCookieOptions(maxAgeMs = 7 * 24 * 60 * 60 * 1000): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProd,
    // Cross-site requests require SameSite=None over HTTPS
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function getCsrfCookieOptions(maxAgeMs = 7 * 24 * 60 * 60 * 1000): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';

  return {
    httpOnly: false,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: maxAgeMs,
  };
}

export function getClearCookieOptions(): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };
}

/**
 * Defense-in-depth CSRF protection when using SameSite=None cookies in production:
 * verifies the browser Origin header against the explicit CORS_ORIGINS allowlist.
 */
export function assertAllowedOrigin(req: Request, res: Response, next: NextFunction) {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();
  if (ORIGIN_EXEMPT_PREFIXES.some((prefix) => req.path.startsWith(prefix))) return next();

  const origin = req.headers.origin;
  if (!origin) return next(); // Non-browser server-to-server or curl calls

  const allowed = (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  if (!allowed.includes(origin.replace(/\/$/, ''))) {
    return res.status(403).json({ error: 'Request origin not allowed' });
  }

  return next();
}

export function verifyCsrfProtection(req: Request, res: Response, next: NextFunction) {
  if (!STATE_CHANGING_METHODS.has(req.method)) return next();
  if (CSRF_EXEMPT_PREFIXES.some((prefix) => req.path.startsWith(prefix))) return next();

  // Only enforce CSRF when authenticating via browser cookie
  const accessCookie = extractCookieValue(req.headers.cookie, ACCESS_COOKIE_NAME);
  if (!accessCookie) return next();

  const csrfCookie = extractCookieValue(req.headers.cookie, CSRF_COOKIE_NAME);
  const csrfHeaderRaw = req.headers['x-csrf-token'];
  const csrfHeader = Array.isArray(csrfHeaderRaw) ? csrfHeaderRaw[0] : csrfHeaderRaw;

  if (!csrfCookie || !csrfHeader || csrfCookie.length !== csrfHeader.length) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token' });
  }

  const valid = crypto.timingSafeEqual(
    Buffer.from(csrfCookie, 'utf8'),
    Buffer.from(csrfHeader, 'utf8'),
  );
  if (!valid) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token' });
  }

  return next();
}
