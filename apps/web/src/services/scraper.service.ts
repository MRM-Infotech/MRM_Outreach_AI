import { apiDownload, apiGet, apiPost, apiPut } from './api.service';

export const scraperService = {
  createPlan: (payload: any) => apiPost<any>('/leads/scrape/plan', payload),
  runChunk: (payload: any) => apiPost<any>('/leads/scrape/chunk', payload, { timeoutMs: 55000 }),
  deepEnrich: (payload: any) => apiPost<any>('/leads/enrich-deep', payload, { timeoutMs: 55000 }),
  listBatches: () => apiGet<Array<{ batchTag: string; leadCount: number }>>('/leads/batches'),
  generateIcebreakers: (payload: any) =>
    apiPost<{ updated: number }>('/leads/generate-icebreakers', payload, { timeoutMs: 55000 }),
  pushGoogleSheets: (payload: any) =>
    apiPost<{ pushed: number }>('/leads/export/google-sheets', payload, { timeoutMs: 30000 }),
  downloadProExport: (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v) q.set(k, v);
    }
    const ext = params.format === 'xlsx' ? 'xlsx' : 'csv';
    return apiDownload(`/leads/export/pro?${q.toString()}`, `mrm-leads-${Date.now()}.${ext}`);
  },
  listSecrets: () => apiGet<any[]>('/integrations/secrets'),
  saveSecret: (keyName: string, value: string) =>
    apiPut<any>('/integrations/secrets', { keyName, value }),
  testSecret: (keyName: string) =>
    apiPost<{ ok: boolean; message: string }>('/integrations/secrets/test', { keyName }),
};
