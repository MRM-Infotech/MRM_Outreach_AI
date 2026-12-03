import apiClient from './api';

export interface ScrapeJob {
  id: string;
  organizationId: string;
  idempotencyKey?: string | null;
  targetUrl: string;
  targetUrls?: string[] | null;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  foundCount: number;
  createdCount: number;
  skippedCount: number;
  errorMessage?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export async function getScrapeJobs(): Promise<ScrapeJob[]> {
  const { data } = await apiClient.get<ScrapeJob[]>('/scrape-jobs');
  return data;
}

export async function createScrapeJob(payload: {
  targetUrls: string[];
  enqueueEnrichment?: boolean;
  idempotencyKey: string;
}): Promise<{ idempotent: boolean; job: ScrapeJob }> {
  const { data } = await apiClient.post<{ idempotent: boolean; job: ScrapeJob }>(
    '/scrape-jobs',
    {
      targetUrls: payload.targetUrls,
      enqueueEnrichment: Boolean(payload.enqueueEnrichment),
    },
    {
      headers: {
        'X-Idempotency-Key': payload.idempotencyKey,
      },
    },
  );
  return data;
}
