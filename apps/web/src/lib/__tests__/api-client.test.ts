import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  apiRequest,
  registerUnauthenticatedHandler,
  setCsrfToken,
  validateSafeRedirect,
} from '../api-client';

describe('apiRequest & redirect security', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    setCsrfToken(null);
    registerUnauthenticatedHandler(null);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('validates redirect paths strictly to same-origin relative URLs', () => {
    expect(validateSafeRedirect('/leads?page=2')).toBe('/leads?page=2');
    expect(validateSafeRedirect('//evil.example/phish')).toBe('/');
    expect(validateSafeRedirect('https://evil.example')).toBe('/');
    expect(validateSafeRedirect('javascript:alert(1)')).toBe('/');
    expect(validateSafeRedirect('/\\evil')).toBe('/');
    expect(validateSafeRedirect(null)).toBe('/');
  });

  it('attaches credentials: include and X-CSRF-Token on mutations', async () => {
    setCsrfToken('csrf-test-token-123');
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    global.fetch = mockFetch;

    const res = await apiRequest('/leads', {
      method: 'POST',
      body: { businessName: 'Test Co' },
    });

    expect(res.ok).toBe(true);
    const [, init] = mockFetch.mock.calls[0];
    expect(init.credentials).toBe('include');
    expect(init.headers['X-CSRF-Token']).toBe('csrf-test-token-123');
  });

  it('tries ONE silent refresh on 401 and replays request when refresh succeeds', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Expired' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: ['a'] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    global.fetch = mockFetch;

    const res = await apiRequest('/leads', {
      schema: z.object({ items: z.array(z.string()) }),
    });

    expect(res.ok).toBe(true);
    expect(res.data?.items).toEqual(['a']);
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('maps 403, 429 (Retry-After), and 500 with requestId cleanly', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: { 'content-type': 'application/json', 'x-request-id': 'req-403' },
      }),
    );
    const r403 = await apiRequest('/admin/users');
    expect(r403.ok).toBe(false);
    expect(r403.errorDetail?.code).toBe('FORBIDDEN');

    global.fetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Too many requests' }), {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '45' },
      }),
    );
    const r429 = await apiRequest('/auth/login', { method: 'POST', body: {} });
    expect(r429.errorDetail?.code).toBe('RATE_LIMITED');
    expect(r429.errorDetail?.retryAfterSeconds).toBe(45);
    expect(r429.error).toContain('45 seconds');

    global.fetch = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'SQLSTATE leak should be hidden' }), {
        status: 500,
        headers: { 'content-type': 'application/json', 'x-request-id': 'req-500-abc' },
      }),
    );
    const r500 = await apiRequest('/leads');
    expect(r500.errorDetail?.code).toBe('SERVER');
    expect(r500.requestId).toBe('req-500-abc');
    expect(r500.error).not.toContain('SQLSTATE');
  });

  it('retries GET on network failure with backoff, but NEVER retries POST mutations', async () => {
    const getMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    global.fetch = getMock;
    const getRes = await apiRequest('/health', { maxGetRetries: 1 });
    expect(getRes.ok).toBe(true);
    expect(getMock).toHaveBeenCalledTimes(2);

    const postMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    global.fetch = postMock;
    const postRes = await apiRequest('/leads', { method: 'POST', body: { a: 1 } });
    expect(postRes.ok).toBe(false);
    expect(postRes.errorDetail?.code).toBe('NETWORK');
    expect(postMock).toHaveBeenCalledTimes(1);
  });

  it('handles AbortController timeouts gracefully', async () => {
    global.fetch = vi.fn().mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        }),
    );

    const res = await apiRequest('/leads', { timeoutMs: 25, maxGetRetries: 0 });
    expect(res.ok).toBe(false);
    expect(res.errorDetail?.code).toBe('TIMEOUT');
    expect(res.error).toMatch(/timed out/i);
  });
});
