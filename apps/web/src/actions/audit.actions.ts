import { auditService } from '@/services/audit.service';
import type { ActionResult } from './auth.actions';

export async function runLeadAuditAction(leadId: string, forceFresh = true): Promise<ActionResult> {
  if (!leadId) return { ok: false, error: 'Lead ID is required.' };
  const res = await auditService.runAiAnalysis(leadId, forceFresh);
  if (!res.ok) {
    return { ok: false, error: res.error ?? 'Failed to run website audit.' };
  }
  return { ok: true, data: res.data };
}
