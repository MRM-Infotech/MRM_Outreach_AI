'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { z } from 'zod';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Keyboard,
  RefreshCw,
  Save,
  Settings2,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  draftItemSchema,
  draftSettingsSchema,
  type DraftItem,
  type DraftSettings,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { maskEmailForViewer, useCan } from '@/lib/auth-context';
import { plainTextToSanitizedHtml } from '@/lib/sanitize-html';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  NotAvailableState,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';
import { EmailStatusBadge } from '@/components/leads/EmailStatusBadge';

const draftsResponseSchema = z.union([
  z.array(draftItemSchema).transform((drafts) => ({
    drafts,
    bulkApprovalSampleRule: { minSampleRatio: 0.2, minSampleCount: 2 },
  })),
  z.object({
    drafts: z.array(draftItemSchema).default([]),
    bulkApprovalSampleRule: z
      .object({
        minSampleRatio: z.number().default(0.2),
        minSampleCount: z.number().default(2),
      })
      .optional()
      .default({ minSampleRatio: 0.2, minSampleCount: 2 }),
  }),
  z
    .object({ data: z.array(draftItemSchema).default([]) })
    .transform((v) => ({
      drafts: v.data,
      bulkApprovalSampleRule: { minSampleRatio: 0.2, minSampleCount: 2 },
    })),
]);

function getDraftBody(draft: DraftItem): string {
  return draft.bodyText ?? draft.body ?? '';
}

export function EmailStudioWorkspace({ initialDraftId }: { initialDraftId?: string }) {
  const canReview = useCan('drafts:review');
  const canSeeUnmaskedEmail = useCan('leads:email_unmasked');
  const toast = useToast();

  const [tab, setTab] = useState<'queue' | 'settings'>('queue');
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [sampleRule, setSampleRule] = useState({ minSampleRatio: 0.2, minSampleCount: 2 });
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(initialDraftId ?? null);
  const [reviewedIds, setReviewedIds] = useState<Set<string>>(new Set());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);

  // Editor & preview state
  const [isEditing, setIsEditing] = useState(false);
  const [editSubject, setEditSubject] = useState('');
  const [editBody, setEditBody] = useState('');
  const [previewMode, setPreviewMode] = useState<'plain' | 'html'>('plain');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Bulk approve state
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkGapMissing, setBulkGapMissing] = useState(false);

  // Draft settings state
  const [settings, setSettings] = useState<DraftSettings>({
    tone: 'consultative',
    language: 'English',
    length: 'short',
    signature: 'Best regards,\nMRM Infotech Team',
    offeredServices: ['Website Redesign', 'Local SEO'],
  });
  const [servicesInput, setServicesInput] = useState('Website Redesign, Local SEO');
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMissing, setSettingsMissing] = useState(false);

  const loadDrafts = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await apiRequest('/email-drafts', {
      method: 'GET',
      schema: draftsResponseSchema,
    });
    if (res.ok && res.data) {
      setDrafts(res.data.drafts);
      setSampleRule(res.data.bulkApprovalSampleRule);
      if (res.data.drafts.length > 0) {
        setSelectedId((prev) =>
          prev && res.data!.drafts.some((d) => d.id === prev) ? prev : res.data!.drafts[0].id,
        );
      }
    } else {
      setError(res.error);
      setRequestId(res.requestId);
    }
    setLoading(false);
  }, []);

  const loadSettings = useCallback(async () => {
    if (!canReview) return;
    setSettingsLoading(true);
    setSettingsMissing(false);
    const res = await apiRequest('/draft-settings', {
      method: 'GET',
      schema: draftSettingsSchema,
      maxGetRetries: 0,
    });
    if (res.ok && res.data) {
      setSettings(res.data);
      setServicesInput(res.data.offeredServices.join(', '));
    } else if (res.status === 404 || res.status === 501) {
      setSettingsMissing(true);
    }
    setSettingsLoading(false);
  }, [canReview]);

  useEffect(() => {
    void loadDrafts();
  }, [loadDrafts]);

  useEffect(() => {
    if (tab === 'settings') {
      void loadSettings();
    }
  }, [tab, loadSettings]);

  const filteredDrafts = useMemo(
    () => drafts.filter((d) => (!statusFilter ? true : d.status === statusFilter)),
    [drafts, statusFilter],
  );

  const activeIndex = useMemo(
    () => Math.max(0, filteredDrafts.findIndex((d) => d.id === selectedId)),
    [filteredDrafts, selectedId],
  );

  const activeDraft = filteredDrafts[activeIndex] ?? filteredDrafts[0] ?? null;

  // Record active draft as sampled/reviewed when displayed
  useEffect(() => {
    if (activeDraft && activeDraft.status === 'DRAFT') {
      setReviewedIds((prev) => {
        if (prev.has(activeDraft.id)) return prev;
        const next = new Set(prev);
        next.add(activeDraft.id);
        return next;
      });
    }
  }, [activeDraft]);

  const selectDraft = useCallback((draft: DraftItem) => {
    setSelectedId(draft.id);
    setIsEditing(false);
  }, []);

  const startEditing = useCallback(() => {
    if (!activeDraft || !canReview) return;
    setEditSubject(activeDraft.subject);
    setEditBody(getDraftBody(activeDraft));
    setIsEditing(true);
  }, [activeDraft, canReview]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDraft || !canReview || actionLoading) return;
    setActionLoading('save');
    const res = await apiRequest(`/email-drafts/${encodeURIComponent(activeDraft.id)}`, {
      method: 'PATCH',
      body: { subject: editSubject.trim(), bodyText: editBody },
      schema: draftItemSchema,
    });
    setActionLoading(null);

    if (res.ok && res.data) {
      setDrafts((prev) => prev.map((d) => (d.id === activeDraft.id ? res.data! : d)));
      setIsEditing(false);
      toast.success('Draft edits saved.');
    } else {
      toast.error(res.error ?? 'Could not save draft edits.');
    }
  };

  const runDraftAction = useCallback(
    async (action: 'approve' | 'reject' | 'regenerate') => {
      if (!activeDraft || !canReview || actionLoading) return;
      if (action === 'approve' && activeDraft.status === 'BLOCKED') {
        toast.error('Blocked drafts cannot be approved.');
        return;
      }

      setActionLoading(action);
      const res = await apiRequest(
        `/email-drafts/${encodeURIComponent(activeDraft.id)}/${action}`,
        {
          method: 'POST',
          schema: draftItemSchema,
        },
      );
      setActionLoading(null);

      if (res.ok && res.data) {
        setDrafts((prev) => prev.map((d) => (d.id === activeDraft.id ? res.data! : d)));
        setIsEditing(false);
        toast.success(
          action === 'approve'
            ? 'Draft approved for campaign dispatch.'
            : action === 'reject'
              ? 'Draft rejected.'
              : 'Draft regenerated from audit evidence.',
        );
      } else {
        toast.error(res.error ?? `Failed to ${action} draft.`);
      }
    },
    [activeDraft, canReview, actionLoading, toast],
  );

  // Keyboard shortcuts (A approve, E edit, G regenerate, R reject, J next, K prev)
  useEffect(() => {
    if (tab !== 'queue') return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key === 'j' && filteredDrafts.length > 0) {
        event.preventDefault();
        const next = filteredDrafts[Math.min(filteredDrafts.length - 1, activeIndex + 1)];
        if (next) selectDraft(next);
      } else if (key === 'k' && filteredDrafts.length > 0) {
        event.preventDefault();
        const prev = filteredDrafts[Math.max(0, activeIndex - 1)];
        if (prev) selectDraft(prev);
      } else if (canReview && activeDraft) {
        if (key === 'a' && activeDraft.status !== 'BLOCKED') {
          event.preventDefault();
          void runDraftAction('approve');
        } else if (key === 'e') {
          event.preventDefault();
          startEditing();
        } else if (key === 'g') {
          event.preventDefault();
          void runDraftAction('regenerate');
        } else if (key === 'r') {
          event.preventDefault();
          void runDraftAction('reject');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tab, filteredDrafts, activeIndex, activeDraft, canReview, runDraftAction, selectDraft, startEditing]);

  // Bulk approve sampling rule calculation
  const pendingDrafts = useMemo(
    () => drafts.filter((d) => d.status === 'DRAFT'),
    [drafts],
  );
  const requiredSample = useMemo(
    () =>
      pendingDrafts.length === 0
        ? 0
        : Math.min(
            pendingDrafts.length,
            Math.max(
              sampleRule.minSampleCount,
              Math.ceil(pendingDrafts.length * sampleRule.minSampleRatio),
            ),
          ),
    [pendingDrafts.length, sampleRule],
  );
  const sampledPendingCount = useMemo(
    () => pendingDrafts.filter((d) => reviewedIds.has(d.id)).length,
    [pendingDrafts, reviewedIds],
  );
  const canBulkApprove = pendingDrafts.length > 0 && sampledPendingCount >= requiredSample;

  const handleBulkApprove = async () => {
    if (!canReview || !canBulkApprove || actionLoading) return;
    setActionLoading('bulk');
    setBulkGapMissing(false);
    const draftIds = pendingDrafts.map((d) => d.id);
    const res = await apiRequest('/drafts/bulk-approve', {
      method: 'POST',
      body: { draftIds },
    });
    setActionLoading(null);
    setBulkConfirmOpen(false);

    if (res.ok) {
      toast.success(`Bulk-approved ${draftIds.length} unblocked draft(s).`);
      await loadDrafts();
    } else if (res.status === 404 || res.status === 501) {
      setBulkGapMissing(true);
    } else {
      toast.error(res.error ?? 'Bulk approval failed.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReview || settingsSaving) return;
    setSettingsSaving(true);
    setSettingsMissing(false);

    const offeredServices = servicesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await apiRequest('/draft-settings', {
      method: 'PUT',
      body: { ...settings, offeredServices },
      schema: draftSettingsSchema,
    });
    setSettingsSaving(false);

    if (res.ok && res.data) {
      setSettings(res.data);
      toast.success('Draft generation settings updated.');
    } else if (res.status === 404 || res.status === 501) {
      setSettingsMissing(true);
    } else {
      toast.error(res.error ?? 'Could not save draft settings.');
    }
  };

  const sanitizedHtmlPreview = useMemo(
    () => (activeDraft ? plainTextToSanitizedHtml(getDraftBody(activeDraft)) : ''),
    [activeDraft],
  );

  return (
    <div className="space-y-6">
      {/* Header + Tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Draft Review Queue
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Review every AI-drafted email alongside its verified audit evidence before dispatch. Plain-text rendering is default; HTML preview is sanitized.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#E3E0F4] bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
              tab === 'queue' ? 'bg-[#3525CD] text-white' : 'text-[#464555] hover:text-[#1B1B24]'
            }`}
          >
            Review Queue ({drafts.length})
          </button>
          {canReview && (
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
                tab === 'settings'
                  ? 'bg-[#3525CD] text-white'
                  : 'text-[#464555] hover:text-[#1B1B24]'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              Draft Settings
            </button>
          )}
        </div>
      </div>

      {tab === 'settings' ? (
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-6 space-y-5 max-w-2xl">
          <div>
            <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
              AI Draft Generation Defaults
            </h2>
            <p className="mt-1 text-xs text-[#464555]">
              Control tone, language, length, signature, and services offered across generated outreach emails.
            </p>
          </div>

          {settingsMissing && (
            <NotAvailableState
              feature="Workspace draft settings persistence"
              endpoint="GET/PUT /api/draft-settings"
              gapId="GAP-F5-02"
            />
          )}

          {settingsLoading ? (
            <LoadingSkeleton rows={3} />
          ) : (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="ds-tone" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                    Tone
                  </label>
                  <select
                    id="ds-tone"
                    value={settings.tone}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        tone: e.target.value as DraftSettings['tone'],
                      }))
                    }
                    className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
                  >
                    <option value="consultative">Consultative</option>
                    <option value="professional">Professional</option>
                    <option value="friendly">Friendly</option>
                    <option value="direct">Direct</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ds-language" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                    Language
                  </label>
                  <input
                    id="ds-language"
                    type="text"
                    value={settings.language}
                    onChange={(e) => setSettings((s) => ({ ...s, language: e.target.value }))}
                    className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
                  />
                </div>

                <div>
                  <label htmlFor="ds-length" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                    Target Length
                  </label>
                  <select
                    id="ds-length"
                    value={settings.length}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        length: e.target.value as DraftSettings['length'],
                      }))
                    }
                    className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
                  >
                    <option value="short">Short (under 110 words)</option>
                    <option value="medium">Medium (110–180 words)</option>
                    <option value="detailed">Detailed (180–250 words)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="ds-services" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                  Offered Agency Services (comma separated)
                </label>
                <input
                  id="ds-services"
                  type="text"
                  value={servicesInput}
                  onChange={(e) => setServicesInput(e.target.value)}
                  className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
                />
              </div>

              <div>
                <label htmlFor="ds-signature" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                  Email Signature
                </label>
                <textarea
                  id="ds-signature"
                  rows={4}
                  value={settings.signature}
                  onChange={(e) => setSettings((s) => ({ ...s, signature: e.target.value }))}
                  className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
                />
              </div>

              <Button type="submit" variant="primary" loading={settingsSaving} loadingText="Saving...">
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Draft Settings
              </Button>
            </form>
          )}
        </section>
      ) : (
        <>
          {/* Sampling & Keyboard Shortcut Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-[#E3E0F4] bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#464555]">
              <Keyboard className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
              <span>Shortcuts:</span>
              <kbd className="rounded border border-[#E3E0F4] bg-[#F8F7FC] px-1.5 py-0.5 font-mono text-[11px]">J/K</kbd>
              <span>Next/Prev</span>
              {canReview && (
                <>
                  <kbd className="rounded border border-[#E3E0F4] bg-[#F8F7FC] px-1.5 py-0.5 font-mono text-[11px]">A</kbd>
                  <span>Approve</span>
                  <kbd className="rounded border border-[#E3E0F4] bg-[#F8F7FC] px-1.5 py-0.5 font-mono text-[11px]">E</kbd>
                  <span>Edit</span>
                  <kbd className="rounded border border-[#E3E0F4] bg-[#F8F7FC] px-1.5 py-0.5 font-mono text-[11px]">G</kbd>
                  <span>Regenerate</span>
                  <kbd className="rounded border border-[#E3E0F4] bg-[#F8F7FC] px-1.5 py-0.5 font-mono text-[11px]">R</kbd>
                  <span>Reject</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="draft-status-filter" className="sr-only">
                Filter drafts by status
              </label>
              <select
                id="draft-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-[#E3E0F4] bg-white px-2.5 py-1.5 text-xs text-[#1B1B24]"
              >
                <option value="">All statuses</option>
                <option value="DRAFT">Pending review (DRAFT)</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="BLOCKED">Blocked</option>
              </select>

              {canReview && pendingDrafts.length > 0 && (
                <>
                  <StatusChip
                    tone={canBulkApprove ? 'success' : 'warning'}
                    label={`Sampled ${sampledPendingCount}/${requiredSample} required`}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!canBulkApprove}
                    onClick={() => setBulkConfirmOpen(true)}
                  >
                    <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Bulk Approve ({pendingDrafts.length})
                  </Button>
                </>
              )}
            </div>
          </div>

          {bulkGapMissing && (
            <NotAvailableState
              feature="Bulk draft approval"
              endpoint="POST /api/drafts/bulk-approve"
              gapId="GAP-F5-01"
            />
          )}

          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : error ? (
            <ErrorState message={error} requestId={requestId} onRetry={loadDrafts} />
          ) : filteredDrafts.length === 0 || !activeDraft ? (
            <EmptyState
              title="No email drafts in this view"
              description="Generate outreach drafts from an AI website audit or campaign to start reviewing."
              action={
                <Link
                  href="/analysis"
                  className="inline-flex min-h-[40px] items-center rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0]"
                >
                  Open AI Audits
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left Column: Draft Queue List */}
              <aside className="rounded-xl border border-[#E3E0F4] bg-white p-3 lg:col-span-3">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-[#1B1B24]">
                    Queue ({filteredDrafts.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={activeIndex <= 0}
                      aria-label="Previous draft"
                      onClick={() => selectDraft(filteredDrafts[activeIndex - 1])}
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={activeIndex >= filteredDrafts.length - 1}
                      aria-label="Next draft"
                      onClick={() => selectDraft(filteredDrafts[activeIndex + 1])}
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <ul className="max-h-[540px] space-y-1.5 overflow-y-auto">
                  {filteredDrafts.map((item) => {
                    const isSelected = item.id === activeDraft.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => selectDraft(item)}
                          className={`w-full rounded-lg border p-2.5 text-left transition ${
                            isSelected
                              ? 'border-[#3525CD] bg-[#F2EFFF]'
                              : 'border-[#E3E0F4] bg-white hover:bg-[#F8F7FC]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-[#1B1B24]">
                              {item.lead?.businessName ?? 'Lead Draft'}
                            </span>
                            <StatusChip
                              tone={
                                item.status === 'APPROVED'
                                  ? 'success'
                                  : item.status === 'BLOCKED' || item.status === 'REJECTED'
                                    ? 'danger'
                                    : 'info'
                              }
                              label={item.status}
                            />
                          </div>
                          <p className="mt-1 truncate text-[11px] text-[#464555]">{item.subject}</p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </aside>

              {/* Center: Lead Info & Audit Evidence */}
              <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4 lg:col-span-4">
                <div>
                  <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
                    Lead &amp; Verified Audit Evidence
                  </h2>
                  <p className="mt-0.5 text-xs text-[#464555]">
                    Confirm every claim in the draft matches captured facts.
                  </p>
                </div>

                <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1B1B24]">
                      {activeDraft.lead?.businessName ?? 'Unnamed Business'}
                    </span>
                    {activeDraft.lead?.id && (
                      <Link
                        href={`/leads/${encodeURIComponent(activeDraft.lead.id)}`}
                        className="font-medium text-[#3525CD] hover:underline"
                      >
                        Lead Detail
                      </Link>
                    )}
                  </div>
                  <p className="font-mono text-[11px] text-[#464555] break-all">
                    Email:{' '}
                    {canSeeUnmaskedEmail
                      ? activeDraft.lead?.businessEmail ?? activeDraft.lead?.email ?? '—'
                      : maskEmailForViewer(
                          activeDraft.lead?.businessEmail ?? activeDraft.lead?.email ?? null,
                        )}
                  </p>
                  {activeDraft.lead?.emailStatus && (
                    <EmailStatusBadge status={activeDraft.lead.emailStatus} />
                  )}
                  {activeDraft.lead?.website && (
                    <p className="text-[11px] text-[#464555] break-all">
                      Website: {activeDraft.lead.website}
                    </p>
                  )}
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#1B1B24]">
                    Cited Audit Evidence ({activeDraft.auditEvidence.length})
                  </h3>
                  {activeDraft.auditEvidence.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[#E3E0F4] p-3 text-xs text-[#464555]">
                      No audit evidence snippets linked to this draft.
                    </p>
                  ) : (
                    activeDraft.auditEvidence.map((ev, idx) => (
                      <div
                        key={ev.id ?? ev.evidenceId ?? idx}
                        className="rounded-lg border border-[#E3E0F4] bg-white p-3 space-y-1.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-semibold text-[#1B1B24]">{ev.claim}</span>
                          <StatusChip
                            tone={
                              ev.severity === 'high'
                                ? 'danger'
                                : ev.severity === 'medium'
                                  ? 'warning'
                                  : 'info'
                            }
                            label={ev.severity.toUpperCase()}
                          />
                        </div>
                        {ev.evidenceId && (
                          <span className="inline-block rounded bg-[#EAE6F4] px-1.5 py-0.5 font-mono text-[10px] text-[#464555]">
                            {ev.evidenceId}
                          </span>
                        )}
                        {ev.evidenceSnippet && (
                          <p className="font-mono text-[11px] text-[#464555]">
                            {ev.evidenceSnippet}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* Right: Draft Content, Blocked Banner & Actions */}
              <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-4 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
                      Draft Message
                    </h2>
                    <StatusChip
                      tone={
                        activeDraft.status === 'APPROVED'
                          ? 'success'
                          : activeDraft.status === 'BLOCKED' || activeDraft.status === 'REJECTED'
                            ? 'danger'
                            : 'info'
                      }
                      label={activeDraft.status}
                    />
                  </div>

                  {!isEditing && (
                    <div className="inline-flex rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPreviewMode('plain')}
                        className={`rounded px-2.5 py-1 font-medium ${
                          previewMode === 'plain' ? 'bg-white text-[#1B1B24] shadow-2xs' : 'text-[#464555]'
                        }`}
                      >
                        Plain Text
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode('html')}
                        className={`rounded px-2.5 py-1 font-medium ${
                          previewMode === 'html' ? 'bg-white text-[#1B1B24] shadow-2xs' : 'text-[#464555]'
                        }`}
                      >
                        Sanitized HTML
                      </button>
                    </div>
                  )}
                </div>

                {/* Blocked Draft Warning */}
                {activeDraft.status === 'BLOCKED' && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-[#BA1A1A]/40 bg-[#FFDAD6] p-3.5 text-xs text-[#93000A]"
                  >
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Draft blocked from approval</p>
                      <p className="mt-0.5">
                        {activeDraft.blockedReason ??
                          'This draft failed automated safety or evidence grounding checks. Edit or regenerate it before approval.'}
                      </p>
                    </div>
                  </div>
                )}

                {isEditing ? (
                  <form onSubmit={handleSaveEdit} className="space-y-3">
                    <div>
                      <label htmlFor="edit-draft-subject" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                        Subject Line
                      </label>
                      <input
                        id="edit-draft-subject"
                        type="text"
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-draft-body" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                        Message Body (Plain Text)
                      </label>
                      <textarea
                        id="edit-draft-body"
                        rows={11}
                        value={editBody}
                        onChange={(e) => setEditBody(e.target.value)}
                        className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 font-mono text-xs leading-relaxed text-[#1B1B24]"
                      />
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setIsEditing(false)}>
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        loading={actionLoading === 'save'}
                        loadingText="Saving..."
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        Save Draft
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2.5">
                      <p className="text-[11px] font-medium text-[#464555]">Subject</p>
                      <p className="mt-0.5 text-sm font-semibold text-[#1B1B24]">
                        {activeDraft.subject}
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#E3E0F4] bg-white p-4">
                      {previewMode === 'plain' ? (
                        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#1B1B24]">
                          {getDraftBody(activeDraft)}
                        </pre>
                      ) : (
                        <div
                          className="prose prose-sm max-w-none text-sm leading-relaxed text-[#1B1B24]"
                          dangerouslySetInnerHTML={{ __html: sanitizedHtmlPreview }}
                        />
                      )}
                    </div>

                    <p className="text-[11px] text-[#464555]">
                      Model: <span className="font-mono">{activeDraft.llmProvider ?? 'gemini'} / {activeDraft.llmModel ?? 'default'}</span>
                    </p>
                  </div>
                )}

                {/* Action Bar */}
                {canReview && !isEditing && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#E3E0F4] pt-4">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={activeDraft.status === 'BLOCKED'}
                      loading={actionLoading === 'approve'}
                      loadingText="Approving..."
                      onClick={() => runDraftAction('approve')}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Approve (A)
                    </Button>
                    <Button variant="secondary" size="sm" onClick={startEditing}>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit (E)
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={actionLoading === 'regenerate'}
                      loadingText="Regenerating..."
                      onClick={() => runDraftAction('regenerate')}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Regenerate (G)
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={actionLoading === 'reject'}
                      loadingText="Rejecting..."
                      onClick={() => runDraftAction('reject')}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject (R)
                    </Button>
                  </div>
                )}

                {!canReview && (
                  <div className="flex items-center gap-2 rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3 text-xs text-[#464555]">
                    <AlertTriangle className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
                    <span>Read-only Viewer mode. Manager or Admin role is required to approve or edit drafts.</span>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={bulkConfirmOpen}
        title={`Bulk approve ${pendingDrafts.length} pending drafts?`}
        description={`You have sampled ${sampledPendingCount} of ${requiredSample} required drafts. Blocked drafts will remain excluded automatically.`}
        confirmLabel="Approve All Unblocked"
        variant="primary"
        loading={actionLoading === 'bulk'}
        onConfirm={handleBulkApprove}
        onCancel={() => setBulkConfirmOpen(false)}
      />
    </div>
  );
}
