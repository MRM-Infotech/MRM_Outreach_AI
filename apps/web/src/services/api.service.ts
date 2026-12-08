import { apiRequest, downloadAuthenticatedBlob, type ApiResult } from '@/lib/api-client';
import type { ZodType } from 'zod';

export async function apiGet<T>(path: string, schema?: ZodType<T>): Promise<ApiResult<T>> {
  return apiRequest<T>(path, { method: 'GET', schema });
}

export async function apiPost<T>(
  path: string,
  body?: unknown,
  options?: { schema?: ZodType<T>; timeoutMs?: number },
): Promise<ApiResult<T>> {
  return apiRequest<T>(path, {
    method: 'POST',
    body,
    schema: options?.schema,
    timeoutMs: options?.timeoutMs,
  });
}

export async function apiPatch<T>(
  path: string,
  body?: unknown,
  schema?: ZodType<T>,
): Promise<ApiResult<T>> {
  return apiRequest<T>(path, { method: 'PATCH', body, schema });
}

export async function apiPut<T>(
  path: string,
  body?: unknown,
  schema?: ZodType<T>,
): Promise<ApiResult<T>> {
  return apiRequest<T>(path, { method: 'PUT', body, schema });
}

export async function apiDelete<T>(path: string): Promise<ApiResult<T>> {
  return apiRequest<T>(path, { method: 'DELETE' });
}

export async function apiDownload(path: string, filename: string) {
  return downloadAuthenticatedBlob(path, filename);
}
