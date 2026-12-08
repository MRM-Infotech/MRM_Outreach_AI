import { campaignsService, type CreateCampaignPayload } from '@/services/campaigns.service';
import type { ActionResult } from './auth.actions';

export async function createCampaignAction(payload: CreateCampaignPayload): Promise<ActionResult> {
  if (!payload.name.trim()) {
    return { ok: false, error: 'Campaign name is required.' };
  }
  const res = await campaignsService.create(payload);
  if (!res.ok) return { ok: false, error: res.error ?? 'Could not create campaign.' };
  return { ok: true, data: res.data };
}

export async function generateCampaignDraftsAction(campaignId: string): Promise<ActionResult> {
  const res = await campaignsService.generateDrafts(campaignId);
  if (!res.ok) return { ok: false, error: res.error ?? 'Could not generate AI drafts.' };
  return { ok: true, data: res.data };
}

export async function toggleCampaignAction(
  campaignId: string,
  action: 'start' | 'pause',
): Promise<ActionResult> {
  const res =
    action === 'pause'
      ? await campaignsService.pause(campaignId)
      : await campaignsService.start(campaignId);
  if (!res.ok) return { ok: false, error: res.error ?? `Could not ${action} campaign.` };
  return { ok: true, data: res.data };
}

export async function reviewDraftAction(
  draftId: string,
  action: 'approve' | 'reject' | 'regenerate',
): Promise<ActionResult> {
  const res =
    action === 'approve'
      ? await campaignsService.approveDraft(draftId)
      : action === 'reject'
        ? await campaignsService.rejectDraft(draftId)
        : await campaignsService.regenerateDraft(draftId);
  if (!res.ok) return { ok: false, error: res.error ?? `Failed to ${action} draft.` };
  return { ok: true, data: res.data };
}
