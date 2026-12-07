import type { CookieOptions, NextFunction, Request, Response } from 'express';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ORIGIN_EXEMPT_PREFIXES = ['/api/webhooks/ses', '/api/public/unsubscribe'];

export function getAuthCookieOptions(maxAgeMs = 7 * 24 * 60 * 60 * 1000): CookieOptions {
  const isProd = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProd,
    // Cross-site Vercel -> Render requests require SameSite=None over HTTPS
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
