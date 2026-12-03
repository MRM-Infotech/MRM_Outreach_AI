'use client';

import React, { useEffect, useState } from 'react';
import {
  getStudioDrafts,
  updateStudioDraft,
  approveStudioDraft,
  rejectStudioDraft,
  regenerateStudioDraft,
  sendTestEmail,
  StudioDraftItem,
} from '@/lib/email-studio-api';
import { getTemplates, EmailTemplateItem } from '@/lib/templates-api';
import { getSmtpAccounts, SmtpAccount } from '@/lib/smtp-api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  PenTool,
  Search,
  Sparkles,
  Send,
  CheckCircle2,
  XCircle,
  Eye,
  Smartphone,
  Monitor,
  Loader2,
  Globe,
  MapPin,
  AlertCircle,
  Cpu,
  RefreshCw,
  Mail,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import { toast } from 'sonner';

const VARIABLE_CHIPS = ['businessName', 'location', 'category', 'problem', 'website'];

export function EmailStudioWorkspace() {
  const [drafts, setDrafts] = useState<StudioDraftItem[]>([]);
  const [templates, setTemplates] = useState<EmailTemplateItem[]>([]);
  const [smtpAccounts, setSmtpAccounts] = useState<SmtpAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filter & Selected
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDraft, setSelectedDraft] = useState<StudioDraftItem | null>(null);

  // Editor states
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [isSaving, setIsSaving] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isRightCollapsed, setIsRightCollapsed] = useState(false);

  // Test Email Modal
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [testSmtpId, setTestSmtpId] = useState('');
  const [isSendingTest, setIsSendingTest] = useState(false);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [draftsRes, tplsRes, smtpsRes] = await Promise.all([
        getStudioDrafts(statusFilter, searchQuery),
        getTemplates(),
        getSmtpAccounts(),
      ]);
      setDrafts(draftsRes);
      setTemplates(tplsRes);
      setSmtpAccounts(smtpsRes);

      if (draftsRes.length > 0 && !selectedDraft) {
        selectDraftItem(draftsRes[0]);
      } else if (selectedDraft) {
        const found = draftsRes.find((d) => d.id === selectedDraft.id);
        if (found) selectDraftItem(found);
      }
    } catch {
      toast.error('Failed to load email drafts');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const selectDraftItem = (draft: StudioDraftItem) => {
    setSelectedDraft(draft);
    setSubject(draft.subject);
    setBody(draft.body);
  };

  const handleSaveDraft = async () => {
    if (!selectedDraft) return;
    try {
      setIsSaving(true);
      const updated = await updateStudioDraft(selectedDraft.id, {
        subject,
        body,
      });
      toast.success('Draft saved successfully');
      setDrafts((prev) => prev.map((d) => (d.id === updated.id ? { ...d, subject, body } : d)));
    } catch {
      toast.error('Failed to save draft');
    } finally {
      setIsSaving(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedDraft) return;
    try {
      setIsSaving(true);
      await updateStudioDraft(selectedDraft.id, { subject, body });
      const approved = await approveStudioDraft(selectedDraft.id);
      toast.success('Draft approved! Ready for automated campaign delivery.');
      setSelectedDraft(approved);
      await loadData();
    } catch {
      toast.error('Failed to approve draft');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReject = async () => {
    if (!selectedDraft) return;
    try {
      setIsSaving(true);
      const rejected = await rejectStudioDraft(selectedDraft.id);
      toast.info('Draft rejected from sending queue');
      setSelectedDraft(rejected);
      await loadData();
    } catch {
      toast.error('Failed to reject draft');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAiRegenerate = async () => {
    if (!selectedDraft) return;
    try {
      setIsRegenerating(true);
      const updated = await regenerateStudioDraft(selectedDraft.id);
      setSubject(updated.subject);
      setBody(updated.body);
      toast.success('Draft regenerated with AI insights!');
      await loadData();
    } catch {
      toast.error('Failed to regenerate draft');
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleApplyTemplate = (tplId: string) => {
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl || !selectedDraft?.lead) return;

    let sub = tpl.subject;
    let b = tpl.body;

    const leadVars: Record<string, string> = {
      businessName: selectedDraft.lead.businessName || '',
      location: selectedDraft.lead.location || 'your area',
      category: selectedDraft.lead.businessCategory || 'local services',
      problem: selectedDraft.lead.problem || 'online client booking bottleneck',
      website: selectedDraft.lead.website || '',
    };

    for (const [k, v] of Object.entries(leadVars)) {
      const reg = new RegExp(`{{\\s*${k}\\s*}}`, 'gi');
      sub = sub.replace(reg, v);
      b = b.replace(reg, v);
    }

    setSubject(sub);
    setBody(b);
    toast.success(`Applied template: ${tpl.name}`);
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testSmtpId || !testEmailTo) {
      toast.error('Please choose sending SMTP account and target email');
      return;
    }

    try {
      setIsSendingTest(true);
      await sendTestEmail({
        smtpAccountId: testSmtpId,
        toEmail: testEmailTo.trim(),
        subject,
        body,
        leadId: selectedDraft?.lead?.id,
      });
      toast.success(`Test email dispatched to ${testEmailTo}!`);
      setIsTestModalOpen(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to dispatch test email');
    } finally {
      setIsSendingTest(false);
    }
  };

  const getApprovalBadge = (meta?: any) => {
    const status = meta?.approvalStatus || 'DRAFT';
    if (status === 'APPROVED') {
      return (
        <Badge className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px]">
          Approved
        </Badge>
      );
    }
    if (status === 'REJECTED') {
      return (
        <Badge className="bg-rose-500/10 text-rose-400 border border-rose-500/30 text-[10px]">
          Rejected
        </Badge>
      );
    }
    return (
      <Badge className="bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px]">
        Needs Review
      </Badge>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <PenTool className="h-4 w-4" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Email Studio</h1>
          </div>
          <p className="text-sm text-neutral-400 mt-1">
            Attio-style Human-in-the-Loop workspace: review AI personalized pitches, test send, and approve.
          </p>
        </div>
      </div>

      {/* 3-Pane Workspace */}
      <div className="grid grid-cols-12 gap-4 h-[calc(100vh-210px)] min-h-[580px]">
        {/* Left Pane (Queue List - col-span-3) */}
        <Card className="col-span-12 md:col-span-4 lg:col-span-3 border-neutral-800 bg-neutral-900/80 flex flex-col overflow-hidden">
          {/* Search & Tabs */}
          <div className="p-3 border-b border-neutral-800 space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-500" />
              <Input
                placeholder="Search leads..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData()}
                className="pl-8 h-8 bg-neutral-950 border-neutral-800 text-xs text-white"
              />
            </div>
            <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px]">
              {['ALL', 'PENDING', 'SENT'].map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-2 py-0.5 rounded font-medium transition-colors ${
                    statusFilter === s
                      ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Drafts List */}
          <div className="flex-1 overflow-y-auto divide-y divide-neutral-800/60">
            {isLoading ? (
              <div className="py-12 text-center text-xs text-neutral-500">
                <Loader2 className="mx-auto h-5 w-5 animate-spin text-blue-500 mb-2" />
                Loading drafts...
              </div>
            ) : drafts.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                No email drafts found. Create campaigns to generate pitches.
              </div>
            ) : (
              drafts.map((d) => {
                const isSelected = selectedDraft?.id === d.id;
                return (
                  <div
                    key={d.id}
                    onClick={() => selectDraftItem(d)}
                    className={`p-3 cursor-pointer transition-colors text-xs ${
                      isSelected
                        ? 'bg-blue-600/10 border-l-2 border-blue-500'
                        : 'hover:bg-neutral-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="font-semibold text-white truncate">
                        {d.lead?.businessName || d.toEmail}
                      </span>
                      {getApprovalBadge(d.metadata)}
                    </div>
                    <p className="text-neutral-400 truncate text-[11px] mb-1">
                      {d.subject || '(No subject)'}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-neutral-500">
                      <span>{d.lead?.location || 'Remote'}</span>
                      <span>{new Date(d.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Center Pane (Editor + Live Preview - col-span-6 or 9) */}
        <Card
          className={`col-span-12 md:col-span-8 ${
            isRightCollapsed ? 'lg:col-span-9' : 'lg:col-span-6'
          } border-neutral-800 bg-neutral-900/90 flex flex-col justify-between overflow-hidden`}
        >
          {/* Top Bar */}
          <div className="p-3 px-4 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2 bg-neutral-950/60">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">
                {selectedDraft?.lead?.businessName || 'Recipient'}
              </span>
              <span className="text-xs text-neutral-500">({selectedDraft?.toEmail})</span>
              {getApprovalBadge(selectedDraft?.metadata)}
            </div>

            <div className="flex items-center gap-2">
              {/* Template Select Dropdown */}
              <select
                onChange={(e) => handleApplyTemplate(e.target.value)}
                defaultValue=""
                className="h-7 text-xs px-2 rounded bg-neutral-900 border border-neutral-800 text-neutral-300"
              >
                <option value="" disabled>Apply Template...</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>

              {/* AI Rewrite Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleAiRegenerate}
                disabled={isRegenerating || !selectedDraft}
                className="h-7 text-xs border-indigo-700/50 bg-indigo-950/40 text-indigo-200 hover:bg-indigo-900/50"
              >
                {isRegenerating ? (
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <Sparkles className="h-3 w-3 mr-1 text-amber-300" />
                )}
                AI Rewrite
              </Button>

              {/* Preview Toggle */}
              <div className="flex items-center bg-neutral-950 rounded border border-neutral-800 p-0.5">
                <button
                  onClick={() => setIsPreviewMode(false)}
                  className={`px-2 py-0.5 text-xs rounded transition-colors ${
                    !isPreviewMode ? 'bg-neutral-800 text-white font-medium' : 'text-neutral-400'
                  }`}
                >
                  Edit
                </button>
                <button
                  onClick={() => setIsPreviewMode(true)}
                  className={`px-2 py-0.5 text-xs rounded transition-colors ${
                    isPreviewMode ? 'bg-neutral-800 text-white font-medium' : 'text-neutral-400'
                  }`}
                >
                  Preview
                </button>
              </div>
            </div>
          </div>

          {/* Editor Body or Preview */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {!selectedDraft ? (
              <div className="h-full flex items-center justify-center text-xs text-neutral-500">
                Select a draft from the queue to start editing.
              </div>
            ) : isPreviewMode ? (
              <div className="h-full flex flex-col space-y-3">
                {/* Device Switcher */}
                <div className="flex items-center justify-end gap-1.5 text-xs">
                  <button
                    onClick={() => setPreviewDevice('desktop')}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-xs ${
                      previewDevice === 'desktop'
                        ? 'bg-neutral-800 text-white'
                        : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" /> Desktop
                  </button>
                  <button
                    onClick={() => setPreviewDevice('mobile')}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-xs ${
                      previewDevice === 'mobile'
                        ? 'bg-neutral-800 text-white'
                        : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" /> Mobile
                  </button>
                </div>

                <div className="flex-1 flex justify-center overflow-y-auto">
                  <div
                    className={`bg-white text-neutral-950 p-6 rounded-xl border border-neutral-700 shadow-xl overflow-y-auto transition-all ${
                      previewDevice === 'mobile' ? 'w-[360px]' : 'w-full max-w-xl'
                    }`}
                  >
                    <div className="border-b border-neutral-200 pb-3 mb-3 text-xs">
                      <span className="text-neutral-400 block text-[10px]">Subject:</span>
                      <p className="font-bold text-neutral-900">{subject || '(Empty Subject)'}</p>
                    </div>
                    <div className="text-xs leading-relaxed space-y-2 text-neutral-800 whitespace-pre-wrap">
                      {(body || 'No content')
                        .split(/\n\s*\n/)
                        .map((paragraph, idx) => (
                          <p key={idx}>{paragraph}</p>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Subject Line */}
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-neutral-400">Subject Line</label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Subject..."
                    className="h-8 bg-neutral-950 border-neutral-800 text-xs text-white"
                  />
                </div>

                {/* Variable Chips */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] text-neutral-500">Variables:</span>
                  {VARIABLE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setBody((prev) => `${prev} {{${chip}}}`)}
                      className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
                    >
                      +{`{{${chip}}}`}
                    </button>
                  ))}
                </div>

                {/* Body Textarea */}
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-neutral-400">Email Body (HTML/Text)</label>
                  <Textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={12}
                    placeholder="Write pitch..."
                    className="bg-neutral-950 border-neutral-800 text-xs text-white font-mono leading-relaxed resize-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Bottom Sticky Action Bar */}
          <div className="p-3 border-t border-neutral-800 flex items-center justify-between bg-neutral-950/80">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTestEmailTo(selectedDraft?.lead?.businessEmail || '');
                if (smtpAccounts.length > 0) setTestSmtpId(smtpAccounts[0].id);
                setIsTestModalOpen(true);
              }}
              disabled={!selectedDraft}
              className="border-neutral-800 text-xs text-neutral-300 hover:text-white"
            >
              <Send className="mr-1.5 h-3.5 w-3.5 text-blue-400" />
              Send Test Email
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleReject}
                disabled={isSaving || !selectedDraft}
                className="text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/30"
              >
                <XCircle className="mr-1 h-3.5 w-3.5" />
                Reject
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSaveDraft}
                disabled={isSaving || !selectedDraft}
                className="text-xs border-neutral-800"
              >
                Save Draft
              </Button>
              <Button
                size="sm"
                onClick={handleApprove}
                disabled={isSaving || !selectedDraft}
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
              >
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Approve for Sending
              </Button>
            </div>
          </div>
        </Card>

        {/* Right Pane (Lead Context Drawer - col-span-3) */}
        {!isRightCollapsed && (
          <Card className="hidden lg:flex col-span-3 border-neutral-800 bg-neutral-900/80 flex-col overflow-hidden">
            <div className="p-3 border-b border-neutral-800 flex items-center justify-between bg-neutral-950/60">
              <span className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-blue-400" />
                Lead Business Context
              </span>
              <button
                onClick={() => setIsRightCollapsed(true)}
                className="text-neutral-500 hover:text-neutral-300"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {!selectedDraft?.lead ? (
                <div className="text-neutral-500 text-center py-10">No context available.</div>
              ) : (
                <>
                  <div className="space-y-1">
                    <span className="text-[10px] text-neutral-500 block uppercase font-mono">Company</span>
                    <h4 className="font-semibold text-white">{selectedDraft.lead.businessName}</h4>
                    <div className="flex items-center gap-1.5 text-neutral-400 text-[11px] mt-0.5">
                      <span>{selectedDraft.lead.businessCategory || 'General'}</span>
                      <span>•</span>
                      <span>{selectedDraft.lead.location || 'Remote'}</span>
                    </div>
                  </div>

                  {selectedDraft.lead.website && (
                    <div className="space-y-1">
                      <span className="text-[10px] text-neutral-500 block uppercase font-mono">Website</span>
                      <a
                        href={selectedDraft.lead.website.startsWith('http') ? selectedDraft.lead.website : `https://${selectedDraft.lead.website}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-400 hover:underline flex items-center gap-1 truncate"
                      >
                        <Globe className="h-3 w-3 shrink-0" />
                        {selectedDraft.lead.website.replace(/^https?:\/\//, '')}
                      </a>
                    </div>
                  )}

                  <div className="space-y-1 pt-2 border-t border-neutral-800">
                    <span className="text-[10px] text-amber-400 block uppercase font-mono flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" /> Detected Pain Point
                    </span>
                    <p className="text-neutral-300 leading-relaxed bg-amber-950/20 p-2.5 rounded-lg border border-amber-900/30">
                      {selectedDraft.lead.problem || 'Needs client conversion and booking automation.'}
                    </p>
                  </div>

                  {selectedDraft.lead.aiSummary && (
                    <div className="space-y-1 pt-2 border-t border-neutral-800">
                      <span className="text-[10px] text-purple-400 block uppercase font-mono flex items-center gap-1">
                        <Sparkles className="h-3 w-3" /> AI Summary
                      </span>
                      <p className="text-neutral-300 leading-relaxed bg-neutral-950 p-2.5 rounded-lg border border-neutral-800">
                        {selectedDraft.lead.aiSummary}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* Send Test Email Modal */}
      {isTestModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-xl shadow-2xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Send className="h-4 w-4 text-blue-400" /> Dispatch Test Email
            </h3>
            <p className="text-xs text-neutral-400">
              Sends an immediate real email with subject prefixed by [TEST]. Does not deduct campaign quota or change lead status.
            </p>

            <form onSubmit={handleSendTest} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">From SMTP Account</label>
                <select
                  value={testSmtpId}
                  onChange={(e) => setTestSmtpId(e.target.value)}
                  className="w-full h-8 px-2.5 rounded bg-neutral-950 border border-neutral-800 text-xs text-white"
                  required
                >
                  <option value="" disabled>Select sending account...</option>
                  {smtpAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.displayName} ({acc.fromEmail})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">Recipient Email</label>
                <Input
                  type="email"
                  placeholder="your-test-inbox@gmail.com"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  className="bg-neutral-950 border-neutral-800 text-xs text-white"
                  required
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsTestModalOpen(false)}
                  className="text-xs text-neutral-400"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSendingTest}
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                >
                  {isSendingTest ? 'Sending...' : 'Send Test Now'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
