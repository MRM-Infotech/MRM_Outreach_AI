"use client";

import React, { useState, useEffect } from "react";
import {
  Send,
  Plus,
  Sparkles,
  Mail,
  Loader2,
  CheckCircle,
  Eye,
  Edit2,
  AlertCircle,
  Clock,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import {
  getCampaigns,
  getCampaign,
  createCampaign,
  generateCampaignDrafts,
  updateEmailDraft,
  sendCampaign,
  Campaign,
  EmailLog,
} from "@/lib/campaigns-api";
import { getSmtpAccounts, SmtpAccount } from "@/lib/smtp-api";
import { getLeads, Lead } from "@/lib/leads-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // New Campaign Modal
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [smtpAccounts, setSmtpAccounts] = useState<SmtpAccount[]>([]);
  const [leadsList, setLeadsList] = useState<Lead[]>([]);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [newCampaignName, setNewCampaignName] = useState("");
  const [selectedSmtpId, setSelectedSmtpId] = useState("");
  const [dailyLimit, setDailyLimit] = useState<number>(50);
  const [builderStep, setBuilderStep] = useState<1 | 2 | 3>(1);
  const [promptGuide, setPromptGuide] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  // Edit Draft Modal
  const [editingLog, setEditingLog] = useState<EmailLog | null>(null);
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [isUpdatingDraft, setIsUpdatingDraft] = useState(false);

  // Action Loading
  const [isGeneratingDrafts, setIsGeneratingDrafts] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const fetchCampaigns = async () => {
    setIsLoading(true);
    try {
      const data = await getCampaigns();
      setCampaigns(data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load campaigns");
    } finally {
      setIsLoading(false);
    }
  };

  const loadDependencies = async () => {
    try {
      const [accounts, leads] = await Promise.all([
        getSmtpAccounts(),
        getLeads({ limit: 100 }),
      ]);
      setSmtpAccounts(accounts);
      setLeadsList(leads.data);
      if (accounts.length > 0) setSelectedSmtpId(accounts[0].id);
    } catch (e) {}
  };

  useEffect(() => {
    fetchCampaigns();
    loadDependencies();
  }, []);

  const handleSelectCampaign = async (c: Campaign) => {
    try {
      const full = await getCampaign(c.id);
      setActiveCampaign(full);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to open campaign");
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating) return;
    if (!newCampaignName.trim()) {
      toast.error("Please enter a campaign name");
      return;
    }
    if (selectedLeadIds.length === 0) {
      toast.error("Please select at least 1 lead");
      return;
    }
    if (dailyLimit < 1 || dailyLimit > 500) {
      toast.error("Daily cap must be between 1 and 500");
      return;
    }

    setIsCreating(true);
    try {
      const created = await createCampaign({
        name: newCampaignName.trim(),
        smtpAccountId: selectedSmtpId || undefined,
        aiPromptGuide: promptGuide.trim() || undefined,
        dailyLimit,
        leadIds: selectedLeadIds,
      });
      toast.success("Campaign created with draft queue!");
      setIsNewOpen(false);
      setNewCampaignName("");
      setPromptGuide("");
      setSelectedLeadIds([]);
      setDailyLimit(50);
      setBuilderStep(1);
      fetchCampaigns();
      handleSelectCampaign(created);
    } catch {
      toast.error("Failed to create campaign. Please check your inputs.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleGenerateAiDrafts = async () => {
    if (!activeCampaign) return;
    setIsGeneratingDrafts(true);
    try {
      const res = await generateCampaignDrafts(activeCampaign.id);
      toast.success(res.message);
      const full = await getCampaign(activeCampaign.id);
      setActiveCampaign(full);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "AI Draft generation failed");
    } finally {
      setIsGeneratingDrafts(false);
    }
  };

  const handleSendCampaign = async () => {
    if (!activeCampaign) return;
    if (!confirm(`Are you sure you want to send emails for "${activeCampaign.name}"?`)) return;

    setIsSending(true);
    try {
      const res = await sendCampaign(activeCampaign.id);
      toast.success(
        `Campaign dispatched! Sent: ${res.sentCount}, Suppressed: ${res.blockedCount}, Failed: ${res.failedCount}`
      );
      const full = await getCampaign(activeCampaign.id);
      setActiveCampaign(full);
      fetchCampaigns();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to send campaign");
    } finally {
      setIsSending(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!editingLog) return;
    setIsUpdatingDraft(true);
    try {
      await updateEmailDraft(editingLog.id, {
        subject: draftSubject,
        body: draftBody,
      });
      toast.success("Draft updated!");
      setEditingLog(null);
      if (activeCampaign) {
        const full = await getCampaign(activeCampaign.id);
        setActiveCampaign(full);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to update draft");
    } finally {
      setIsUpdatingDraft(false);
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "SENT":
      case "COMPLETED":
        return "success";
      case "RUNNING":
      case "OPENED":
        return "default";
      case "BOUNCED":
      case "FAILED":
        return "destructive";
      default:
        return "secondary";
    }
  };

  return (
    <div className="space-y-6">
      <Toaster richColors position="top-right" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Campaigns & Outreach</h1>
          <p className="text-sm text-zinc-400 mt-1">
            Personalize cold outreach emails with AI, review drafts, and dispatch safely with anti-spam suppression.
          </p>
        </div>

        <Button onClick={() => setIsNewOpen(true)} className="btn-lime gap-2">
          <Plus className="h-4 w-4" /> New Campaign
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Campaign List */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">All Campaigns</h2>
          {isLoading ? (
            <div className="p-8 text-center text-zinc-400">
              <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-blue-600" />
              Loading...
            </div>
          ) : campaigns.length === 0 ? (
            <Card className="p-6 text-center text-sm text-zinc-400">
              No campaigns found. Create your first campaign to begin cold emailing.
            </Card>
          ) : (
            campaigns.map((c) => (
              <div
                key={c.id}
                onClick={() => handleSelectCampaign(c)}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  activeCampaign?.id === c.id
                    ? "border-blue-600 bg-blue-50/20 shadow-xs"
                    : "border-zinc-200 hover:border-zinc-300 bg-white dark:bg-zinc-950 dark:border-zinc-800"
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">{c.name}</h3>
                  <Badge variant={getStatusBadgeVariant(c.status)}>{c.status}</Badge>
                </div>
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span>{c._count?.emailLogs || 0} Targets</span>
                  <span>{c.smtpAccount?.displayName || "No SMTP Assigned"}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Campaign Workspace / Detail */}
        <div className="lg:col-span-2">
          {activeCampaign ? (
            <Card className="border border-zinc-200 shadow-xs">
              <CardHeader className="p-5 border-b border-zinc-200 flex flex-row items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-lg font-bold">{activeCampaign.name}</CardTitle>
                    <Badge variant={getStatusBadgeVariant(activeCampaign.status)}>
                      {activeCampaign.status}
                    </Badge>
                  </div>
                  <CardDescription className="text-xs mt-1">
                    SMTP: {activeCampaign.smtpAccount?.fromEmail || "None"} • Daily Limit: {activeCampaign.dailyLimit}
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isGeneratingDrafts}
                    onClick={handleGenerateAiDrafts}
                    className="gap-1.5 text-xs text-purple-700 dark:text-purple-300 border-purple-200 hover:bg-purple-50"
                  >
                    {isGeneratingDrafts ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    Generate AI Drafts
                  </Button>

                  <Button
                    size="sm"
                    disabled={isSending}
                    onClick={handleSendCampaign}
                    className="gap-1.5 text-xs"
                  >
                    {isSending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Send Campaign
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-zinc-50/50 dark:bg-zinc-900/50">
                    <TableRow>
                      <TableHead>Prospect</TableHead>
                      <TableHead>Email Subject</TableHead>
                      <TableHead>Delivery Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeCampaign.emailLogs?.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                            {log.lead?.businessName || "Unknown"}
                          </div>
                          <div className="text-[11px] text-zinc-400">{log.toEmail}</div>
                        </TableCell>
                        <TableCell className="max-w-[220px]">
                          <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                            {log.subject}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate max-w-[220px]">
                            {log.body}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-0.5">
                            <Badge variant={getStatusBadgeVariant(log.status)}>
                              {log.status}
                            </Badge>
                            {log.openedAt && (
                              <div className="text-[10px] text-emerald-600 flex items-center gap-1">
                                <Eye className="h-2.5 w-2.5" /> Opened
                              </div>
                            )}
                            {log.errorMessage && (
                              <div className="text-[10px] text-red-500 truncate max-w-[140px]">
                                {log.errorMessage}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setEditingLog(log);
                              setDraftSubject(log.subject);
                              setDraftBody(log.body);
                            }}
                            className="h-7 w-7 text-zinc-600 hover:text-zinc-950"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : (
            <Card className="p-12 text-center text-zinc-400 border border-zinc-200">
              <Mail className="h-8 w-8 mx-auto mb-2 text-zinc-300" />
              <p className="font-semibold text-sm">Select a campaign to view details</p>
              <p className="text-xs mt-1">Review prospect drafts, preview copy, and trigger sending.</p>
            </Card>
          )}
        </div>
      </div>

      {/* New Campaign Multi-Step Builder Dialog */}
      <Dialog
        open={isNewOpen}
        onOpenChange={(open) => {
          setIsNewOpen(open);
          if (!open) setBuilderStep(1);
        }}
      >
        <DialogHeader>
          <DialogTitle>Create Outreach Campaign (Step {builderStep} of 3)</DialogTitle>
          <DialogDescription>
            {builderStep === 1 && "Step 1: Select target prospects for this campaign."}
            {builderStep === 2 && "Step 2: Configure campaign name, daily sending cap, account, and AI guidance."}
            {builderStep === 3 && "Step 3: Review campaign summary before creating drafts."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreateCampaign} className="space-y-4">
          {builderStep === 1 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <Label>Select Target Leads ({selectedLeadIds.length} chosen)</Label>
                <button
                  type="button"
                  className="text-blue-600 hover:underline"
                  onClick={() =>
                    setSelectedLeadIds(
                      selectedLeadIds.length === leadsList.length ? [] : leadsList.map((l) => l.id)
                    )
                  }
                >
                  {selectedLeadIds.length === leadsList.length ? "Deselect All" : "Select All"}
                </button>
              </div>
              <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg max-h-56 overflow-y-auto p-2 space-y-1 text-xs">
                {leadsList.length === 0 ? (
                  <p className="py-6 text-center text-zinc-400">No leads available. Add or scrape leads first.</p>
                ) : (
                  leadsList.map((lead) => (
                    <label
                      key={lead.id}
                      className="flex items-center gap-2 p-1.5 rounded hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedLeadIds.includes(lead.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedLeadIds([...selectedLeadIds, lead.id]);
                          else setSelectedLeadIds(selectedLeadIds.filter((id) => id !== lead.id));
                        }}
                        className="rounded text-blue-600"
                      />
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {lead.businessName}
                      </span>
                      <span className="text-zinc-400 truncate">
                        ({lead.businessEmail || "No Email"})
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          {builderStep === 2 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="campName">Campaign Name *</Label>
                <Input
                  id="campName"
                  required
                  placeholder="e.g. Q4 Real Estate Tech Upgrade"
                  value={newCampaignName}
                  onChange={(e) => setNewCampaignName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="smtpSelect">Sending Account (SMTP / SES)</Label>
                  <select
                    id="smtpSelect"
                    className="flex h-9 w-full rounded-md border border-zinc-200 bg-white px-3 py-1 text-sm shadow-xs dark:border-zinc-800 dark:bg-zinc-950"
                    value={selectedSmtpId}
                    onChange={(e) => setSelectedSmtpId(e.target.value)}
                  >
                    <option value="">Default SES / Select SMTP</option>
                    {smtpAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.displayName} ({acc.fromEmail}) - {acc.usedToday}/{acc.dailyLimit}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="campDailyLimit">Daily Cap (1–500) *</Label>
                  <Input
                    id="campDailyLimit"
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={dailyLimit}
                    onChange={(e) => setDailyLimit(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="promptGuide">AI Copywriter Guidance (Optional)</Label>
                <Textarea
                  id="promptGuide"
                  placeholder="Highlight value proposition, tone, and call-to-action..."
                  value={promptGuide}
                  onChange={(e) => setPromptGuide(e.target.value)}
                />
              </div>
            </div>
          )}

          {builderStep === 3 && (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-4 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-zinc-500">Campaign Name</span>
                <span className="font-semibold">{newCampaignName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Target Prospects</span>
                <span className="font-semibold">{selectedLeadIds.length} lead(s)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Daily Sending Cap</span>
                <span className="font-semibold">{dailyLimit} / day</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Compliance</span>
                <span className="text-emerald-500 font-medium">
                  Pre-send suppression + One-click Unsubscribe enabled
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            {builderStep > 1 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setBuilderStep((s) => (s === 3 ? 2 : 1))}
                disabled={isCreating}
              >
                Back
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsNewOpen(false)}
                disabled={isCreating}
              >
                Cancel
              </Button>
            )}

            {builderStep < 3 ? (
              <Button
                type="button"
                onClick={() => {
                  if (builderStep === 1 && selectedLeadIds.length === 0) {
                    toast.error("Select at least 1 lead to continue");
                    return;
                  }
                  if (builderStep === 2 && !newCampaignName.trim()) {
                    toast.error("Enter a campaign name to continue");
                    return;
                  }
                  setBuilderStep((s) => (s === 1 ? 2 : 3));
                }}
              >
                Next Step
              </Button>
            ) : (
              <Button type="submit" disabled={isCreating}>
                {isCreating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" /> Initializing...
                  </>
                ) : (
                  "Create Campaign"
                )}
              </Button>
            )}
          </DialogFooter>
        </form>
      </Dialog>

      {/* Edit Draft Dialog */}
      <Dialog open={!!editingLog} onOpenChange={(val) => !val && setEditingLog(null)}>
        <DialogHeader>
          <DialogTitle>Human-in-the-Loop Review: Edit Draft</DialogTitle>
          <DialogDescription>
            Personalize or tweak this email before it is sent to {editingLog?.toEmail}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label htmlFor="draftSub">Subject Line</Label>
            <Input
              id="draftSub"
              value={draftSubject}
              onChange={(e) => setDraftSubject(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="draftTxt">Email Body Text</Label>
            <Textarea
              id="draftTxt"
              rows={8}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setEditingLog(null)}
            disabled={isUpdatingDraft}
          >
            Cancel
          </Button>
          <Button onClick={handleSaveDraft} disabled={isUpdatingDraft}>
            {isUpdatingDraft ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
