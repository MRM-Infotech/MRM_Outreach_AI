import type { ZodType, ZodTypeDef } from 'zod';
import { API_BASE_URL } from './env';

export type ApiErrorCode =
  | 'VALIDATION'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'EXPIRED'
  | 'SERVER'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'PARSE_ERROR';

export interface ApiError {
  code: ApiErrorCode;
  status: number;
  message: string;
  fieldErrors: Record<string, string>;
  retryAfterSeconds: number | null;
  requestId: string | null;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
  errorDetail: ApiError | null;
  requestId: string | null;
}

export interface ApiRequestOptions<T = unknown> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
  schema?: ZodType<T, ZodTypeDef, unknown>;
  /** GET retries automatically on network failures; writes NEVER retry automatically. */
  maxGetRetries?: number;
  /** Internal guard so 401 refresh only runs once per call. */
  _skipRefresh?: boolean;
  /** Internal guard so 403 CSRF re-fetch only retries once per call. */
  _skipCsrfRetry?: boolean;
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let cachedCsrfToken: string | null = null;
let onUnauthenticatedHandler: ((returnPath: string) => void) | null = null;

export function registerUnauthenticatedHandler(
  handler: ((returnPath: string) => void) | null,
): void {
  onUnauthenticatedHandler = handler;
}

export function setCsrfToken(token: string | null): void {
  cachedCsrfToken = token;
}

/**
 * Validates redirect targets so user-supplied redirects can ONLY go to
 * relative same-origin paths (blocks //evil.com, http://, javascript:, backslashes).
 */
export function validateSafeRedirect(rawTarget?: string | null): string {
  if (!rawTarget) return '/';
  const trimmed = rawTarget.trim();
  if (!trimmed.startsWith('/')) return '/';
  if (trimmed.startsWith('//') || trimmed.includes('\\') || /^\/https?:/i.test(trimmed)) {
    return '/';
  }
  return trimmed;
}

function readCsrfCookie(): string | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  for (const part of document.cookie.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === 'csrf_token' || key === 'XSRF-TOKEN') {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

function extractFieldErrors(payload: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  if (!payload || typeof payload !== 'object') return map;
  const record = payload as Record<string, unknown>;
  const nested =
    record.error && typeof record.error === 'object'
      ? (record.error as Record<string, unknown>)
      : record;

  if (Array.isArray(nested.issues)) {
    for (const issue of nested.issues) {
      if (issue && typeof issue === 'object') {
        const i = issue as { path?: unknown; message?: unknown };
        if (typeof i.path === 'string' && i.path && typeof i.message === 'string') {
          map[i.path] = i.message;
        }
      }
    }
  }

  if (nested.fieldErrors && typeof nested.fieldErrors === 'object') {
    for (const [k, v] of Object.entries(nested.fieldErrors as Record<string, unknown>)) {
      if (typeof v === 'string') map[k] = v;
    }
  }
  return map;
}

function parseRetryAfter(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const secs = Number(headerValue);
  if (Number.isFinite(secs) && secs >= 0) return Math.ceil(secs);
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    return Math.max(1, Math.ceil((dateMs - Date.now()) / 1000));
  }
  return null;
}

function buildTypedError(
  status: number,
  payload: unknown,
  requestId: string | null,
  retryAfterHeader: string | null,
): ApiError {
  const fieldErrors = extractFieldErrors(payload);
  const retryAfterSeconds = parseRetryAfter(retryAfterHeader);

  const rawMsg =
    payload && typeof payload === 'object'
      ? (typeof (payload as Record<string, unknown>).message === 'string'
          ? String((payload as Record<string, unknown>).message)
          : typeof (payload as Record<string, unknown>).error === 'string'
            ? String((payload as Record<string, unknown>).error)
            : (payload as Record<string, unknown>).error &&
                typeof (payload as Record<string, unknown>).error === 'object' &&
                typeof ((payload as Record<string, unknown>).error as Record<string, unknown>)
                  .message === 'string'
              ? String(
                  ((payload as Record<string, unknown>).error as Record<string, unknown>).message,
                )
              : null)
      : null;

  const safeClientMsg = rawMsg ? rawMsg.slice(0, 180) : null;

  if (status === 400 || status === 422) {
    return {
      code: 'VALIDATION',
      status,
      message: safeClientMsg ?? 'Please review the highlighted fields and try again.',
      fieldErrors,
      retryAfterSeconds: null,
      requestId,
    };
  }
  if (status === 401) {
    return {
      code: 'UNAUTHORIZED',
      status,
      message: safeClientMsg ?? 'Your session has expired. Please sign in again.',
      fieldErrors: {},
      retryAfterSeconds: null,
      requestId,
    };
  }
  if (status === 403) {
    return {
      code: 'FORBIDDEN',
      status,
      message: safeClientMsg ?? 'You do not have permission to perform this action.',
      fieldErrors: {},
      retryAfterSeconds: null,
      requestId,
    };
  }
  if (status === 404) {
    return {
      code: 'NOT_FOUND',
      status,
      message: safeClientMsg ?? 'The requested resource or endpoint is not available yet.',
      fieldErrors: {},
      retryAfterSeconds: null,
      requestId,
    };
  }
  if (status === 409) {
    return {
      code: 'CONFLICT',
      status,
      message: safeClientMsg ?? 'This action conflicts with an existing record.',
      fieldErrors: {},
      retryAfterSeconds: null,
      requestId,
    };
  }
  if (status === 410) {
    return {
      code: 'EXPIRED',
      status,
      message: 'This export or link has expired. Generate a fresh export to download.',
      fieldErrors: {},
      retryAfterSeconds: null,
      requestId,
    };
  }
  if (status === 429) {
    return {
      code: 'RATE_LIMITED',
      status,
      message: retryAfterSeconds
        ? `Too many requests. Please wait ${retryAfterSeconds} seconds and try again.`
        : 'Too many requests. Please wait a moment and try again.',
      fieldErrors: {},
      retryAfterSeconds,
      requestId,
    };
  }

  return {
    code: 'SERVER',
    status,
    message:
      safeClientMsg && safeClientMsg !== 'Internal server error'
        ? safeClientMsg
        : 'Something went wrong on the server. Please try again.',
    fieldErrors: {},
    retryAfterSeconds: null,
    requestId,
  };
}

async function trySilentRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchCsrfTokenFromServer(): Promise<string | null> {
  try {
    const csrfRes = await fetch(`${API_BASE_URL}/auth/csrf`, {
      method: 'GET',
      credentials: 'include',
    });
    if (csrfRes.ok) {
      const csrfData = (await csrfRes.json().catch(() => null)) as { csrfToken?: string } | null;
      if (csrfData?.csrfToken) {
        cachedCsrfToken = csrfData.csrfToken;
        return csrfData.csrfToken;
      }
    }
  } catch {
    // Best-effort CSRF priming
  }
  return readCsrfCookie();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Single centralized API client for the entire frontend:
 * - Uses NEXT_PUBLIC_API_URL
 * - Always sends credentials: 'include' (HttpOnly cookie sessions; zero localStorage tokens)
 * - Sends X-CSRF-Token on state-changing methods
 * - Retries GET with exponential backoff on network errors; NEVER retries writes
 * - Handles 401 via one silent refresh, then triggers validated login redirect
 * - Parses responses with Zod when a schema is provided
 */
export async function apiRequest<T = unknown>(
  path: string,
  options: ApiRequestOptions<T> = {},
): Promise<ApiResult<T>> {
  const {
    method = 'GET',
    body,
    headers = {},
    timeoutMs = 15000,
    signal,
    schema,
    maxGetRetries = 2,
    _skipRefresh = false,
    _skipCsrfRetry = false,
  } = options;

  const url =
    path.startsWith('http://') || path.startsWith('https://')
      ? path
      : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const isMutation = MUTATION_METHODS.has(method);
  const attempts = isMutation ? 1 : Math.max(1, maxGetRetries + 1);

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
      let csrfToken = isMutation ? cachedCsrfToken ?? readCsrfCookie() : null;
      if (isMutation && !csrfToken && !path.startsWith('/auth/')) {
        csrfToken = await fetchCsrfTokenFromServer();
      }

      const reqHeaders: Record<string, string> = {
        Accept: 'application/json',
        ...(!isFormData && body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        ...headers,
      };

      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: reqHeaders,
        body:
          body === undefined
            ? undefined
            : isFormData
              ? (body as FormData)
              : JSON.stringify(body),
        signal: controller.signal,
      });

      const requestId = res.headers.get('x-request-id');
      const contentType = res.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await res.json().catch(() => null)
        : null;

      // 401 handling: attempt ONE silent refresh, then delegate to unauthenticated redirect handler
      if (res.status === 401 && !_skipRefresh && !path.startsWith('/auth/')) {
        const refreshed = await trySilentRefresh();
        if (refreshed) {
          return apiRequest<T>(path, { ...options, _skipRefresh: true });
        }
        if (onUnauthenticatedHandler && typeof window !== 'undefined') {
          const currentPath = validateSafeRedirect(
            `${window.location.pathname}${window.location.search}`,
          );
          const publicPrefixes = [
            '/login',
            '/register',
            '/forgot-password',
            '/reset-password',
            '/verify-email',
            '/features',
            '/pricing',
            '/contact',
            '/welcome',
            '/how-it-works',
            '/services',
            '/privacy',
            '/terms',
            '/cookies',
            '/compliance',
            '/data-deletion',
            '/unsubscribe',
          ];
          const pathOnly = window.location.pathname;
          const isPublicRoute =
            pathOnly === '/' ||
            publicPrefixes.some((p) => pathOnly === p || pathOnly.startsWith(`${p}/`));
          if (!isPublicRoute) {
            onUnauthenticatedHandler(currentPath);
          }
        }
      }

      // 403 CSRF handling: re-fetch CSRF token into memory and retry once
      if (
        res.status === 403 &&
        isMutation &&
        !_skipCsrfRetry &&
        JSON.stringify(payload ?? '').toLowerCase().includes('csrf')
      ) {
        const refreshedCsrf = await fetchCsrfTokenFromServer();
        if (refreshedCsrf) {
          return apiRequest<T>(path, { ...options, _skipCsrfRetry: true });
        }
      }

      if (!res.ok) {
        const errorDetail = buildTypedError(
          res.status,
          payload,
          requestId,
          res.headers.get('retry-after'),
        );
        return {
          ok: false,
          status: res.status,
          data: null,
          error: errorDetail.message,
          errorDetail,
          requestId,
        };
      }

      if (schema) {
        const parsed = schema.safeParse(payload);
        if (!parsed.success) {
          const errorDetail: ApiError = {
            code: 'PARSE_ERROR',
            status: res.status,
            message: 'Received an unexpected data format from the server.',
            fieldErrors: {},
            retryAfterSeconds: null,
            requestId,
          };
          return {
            ok: false,
            status: res.status,
            data: null,
            error: errorDetail.message,
            errorDetail,
            requestId,
          };
        }
        return {
          ok: true,
          status: res.status,
          data: parsed.data,
          error: null,
          errorDetail: null,
          requestId,
        };
      }

      return {
        ok: true,
        status: res.status,
        data: payload as T,
        error: null,
        errorDetail: null,
        requestId,
      };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (!isMutation && !isAbort && attempt < attempts - 1) {
        await sleep(150 * Math.pow(2, attempt));
        continue;
      }

      const errorDetail: ApiError = {
        code: isAbort ? 'TIMEOUT' : 'NETWORK',
        status: 0,
        message: isAbort
          ? 'The request timed out. Please check your connection and try again.'
          : 'Unable to reach the API server. Please check your connection and try again.',
        fieldErrors: {},
        retryAfterSeconds: null,
        requestId: null,
      };
      return {
        ok: false,
        status: 0,
        data: null,
        error: errorDetail.message,
        errorDetail,
        requestId: null,
      };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  const fallback: ApiError = {
    code: 'NETWORK',
    status: 0,
    message: 'Unable to reach the API server.',
    fieldErrors: {},
    retryAfterSeconds: null,
    requestId: null,
  };
  return { ok: false, status: 0, data: null, error: fallback.message, errorDetail: fallback, requestId: null };
}

/**
 * Downloads private files (XLSX exports, rejected-row reports) via an authenticated
 * credentialed request returning a Blob (no public unauthenticated file URLs).
 */
export async function downloadAuthenticatedBlob(
  path: string,
  fallbackFileName: string,
): Promise<{ ok: boolean; error: string | null; status: number }> {
  const url =
    path.startsWith('http://') || path.startsWith('https://')
      ? path
      : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
    });

    if (res.status === 410 || res.status === 404) {
      return {
        ok: false,
        status: res.status,
        error: 'This export has expired or is no longer available. Generate a new export.',
      };
    }
    if (res.status === 403) {
      return {
        ok: false,
        status: 403,
        error: 'You do not have permission to download this file.',
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: 'Unable to download the file right now. Please try again.',
      };
    }

    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fallbackFileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return { ok: true, error: null, status: res.status };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Network error while downloading file. Please try again.',
    };
  }
}
