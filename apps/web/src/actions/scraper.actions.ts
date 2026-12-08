import { scraperService } from '@/services/scraper.service';
import type { ActionResult } from './auth.actions';

export async function createScrapePlanAction(payload: any): Promise<ActionResult<any>> {
  const res = await scraperService.createPlan(payload);
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error ?? 'Failed' };
}

export async function runScrapeChunkAction(payload: any): Promise<ActionResult<any>> {
  const res = await scraperService.runChunk(payload);
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error ?? 'Failed' };
}

export async function runDeepUrlCrawlAction(payload: any): Promise<ActionResult<any>> {
  const res = await scraperService.deepEnrich(payload);
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error ?? 'Failed' };
}

export async function listBatchesAction(): Promise<ActionResult<any>> {
  const res = await scraperService.listBatches();
  return res.ok ? { ok: true, data: res.data } : { ok: false, error: res.error ?? 'Failed' };
}

export async function downloadProExportAction(
  params: Record<string, string | undefined>,
): Promise<ActionResult> {
  const res = await scraperService.downloadProExport(params);
  return res.ok ? { ok: true } : { ok: false, error: res.error ?? 'Export failed' };
}

export async function generateIcebreakersAction(
  payload: any,
): Promise<ActionResult<{ updated: number }>> {
  const res = await scraperService.generateIcebreakers(payload);
  return res.ok
    ? { ok: true, data: res.data ?? undefined }
    : { ok: false, error: res.error ?? 'Failed' };
}

export async function pushToGoogleSheetsAction(
  payload: any,
): Promise<ActionResult<{ pushed: number }>> {
  const res = await scraperService.pushGoogleSheets(payload);
  return res.ok
    ? { ok: true, data: res.data ?? undefined }
    : { ok: false, error: res.error ?? 'Failed' };
}
