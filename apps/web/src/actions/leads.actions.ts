import { leadsService, type DiscoverLeadsPayload } from '@/services/leads.service';
import type { ActionResult } from './auth.actions';

export interface DiscoverLeadsResult {
  provider?: string;
  totalFound?: number;
  totalSaved?: number;
  leads?: Array<{
    id: string;
    businessName: string;
    businessEmail?: string | null;
    businessPhone?: string | null;
    website?: string | null;
    location?: string | null;
  }>;
}

export async function runLeadDiscoveryAction(
  payload: DiscoverLeadsPayload,
): Promise<ActionResult<DiscoverLeadsResult>> {
  if (!payload.niche.trim() || !payload.location.trim()) {
    return { ok: false, error: 'Niche and Location are required.' };
  }
  const res = await leadsService.discover(payload);
  if (!res.ok) {
    return { ok: false, error: res.error ?? 'Lead discovery failed.' };
  }
  return { ok: true, data: res.data ?? undefined };
}

export async function validateSelectedEmailsAction(leadIds: string[]): Promise<ActionResult> {
  if (leadIds.length === 0) {
    return { ok: false, error: 'Select at least one lead first.' };
  }
  const res = await leadsService.validateEmails(leadIds);
  if (!res.ok) {
    return { ok: false, error: res.error ?? 'Email validation failed.' };
  }
  return { ok: true, data: res.data ?? undefined };
}

export async function exportLeadsAction(
  format: 'xlsx' | 'csv',
  filters?: { niche?: string; location?: string; search?: string },
): Promise<ActionResult> {
  const res = await leadsService.exportFile(format, filters);
  if (!res.ok) {
    return { ok: false, error: res.error ?? `Failed to export ${format.toUpperCase()}.` };
  }
  return { ok: true };
}
