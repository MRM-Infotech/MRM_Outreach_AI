"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Clock,
  Phone,
  MessageSquare,
  CheckCircle2,
  Calendar,
  Send,
  Plus,
  Loader2,
  Globe,
  Facebook,
  ExternalLink,
  Tag,
  MapPin,
  Mail,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import {
  Lead,
  LeadActivity,
  getLeadActivities,
  createLeadActivity,
  toggleActivityComplete,
  CreateLeadActivityPayload,
} from "@/lib/leads-api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AiIntelligencePanel } from "@/components/analysis/ai-intelligence-panel";
import { LeadContactsPanel } from "@/components/leads/lead-contacts-panel";
import { toSafeHttpUrl } from "@/lib/utils";

interface LeadDetailSheetProps {
  lead: (Lead & { problem?: string | null; aiSummary?: string | null }) | null;
  open: boolean;
  onClose?: () => void;
  onOpenChange?: (open: boolean) => void;
  onLeadUpdated?: () => void;
}

export function LeadDetailSheet({
  lead,
  open,
  onClose,
  onOpenChange,
  onLeadUpdated,
}: LeadDetailSheetProps) {
  const [activeTab, setActiveTab] = useState<"ai" | "contacts" | "timeline">("ai");
  const [showBreakdown, setShowBreakdown] = useState(true);
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Form states
  const [activityType, setActivityType] = useState<"NOTE" | "CALL" | "FOLLOW_UP">("NOTE");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    if (onClose) onClose();
    if (onOpenChange) onOpenChange(false);
  };

  useEffect(() => {
    if (open && lead) {
      loadActivities();
    }
  }, [open, lead]);

  const loadActivities = async () => {
    if (!lead) return;
    try {
      setIsLoading(true);
      const data = await getLeadActivities(lead.id);
      setActivities(data);
    } catch {
      toast.error("Failed to load activity logs");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead || !title.trim()) return;

    try {
      setIsSubmitting(true);
      const payload: CreateLeadActivityPayload = {
        type: activityType,
        title: title.trim(),
        content: content.trim() || undefined,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
      };

      await createLeadActivity(lead.id, payload);
      toast.success("Activity logged");
      setTitle("");
      setContent("");
      setDueDate("");
      await loadActivities();
      if (onLeadUpdated) onLeadUpdated();
    } catch {
      toast.error("Failed to log activity");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (activityId: string) => {
    try {
      const updated = await toggleActivityComplete(activityId);
      setActivities((prev) =>
        prev.map((a) => (a.id === activityId ? { ...a, isCompleted: updated.isCompleted } : a))
      );
    } catch {
      toast.error("Failed to update status");
    }
  };

  if (!open || !lead) return null;

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "STAGE_CHANGE":
        return <Clock className="h-4 w-4 text-blue-500" />;
      case "CALL":
        return <Phone className="h-4 w-4 text-emerald-500" />;
      case "FOLLOW_UP":
        return <Calendar className="h-4 w-4 text-purple-500" />;
      case "EMAIL_SENT":
        return <Send className="h-4 w-4 text-amber-500" />;
      default:
        return <MessageSquare className="h-4 w-4 text-zinc-500" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={handleClose}
      />

      {/* Drawer */}
      <div className="relative z-50 w-full max-w-xl bg-neutral-950 border-l border-neutral-800 text-neutral-100 h-full flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/60">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-white truncate max-w-[340px]">
                {lead.businessName}
              </h2>
              <Badge variant="outline" className="border-blue-500/30 text-blue-400 bg-blue-500/10">
                {lead.status}
              </Badge>
            </div>
            <p className="text-xs text-neutral-400 mt-1 flex items-center gap-2">
              <span>{lead.businessCategory || "General Industry"}</span>
              <span>•</span>
              <span>{lead.location || "Remote"}</span>
            </p>
          </div>

          <Button variant="ghost" size="icon" onClick={handleClose} className="h-8 w-8 text-neutral-400 hover:text-white">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-neutral-800 bg-neutral-900/40 px-5 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab("ai")}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 transition-colors ${activeTab === "ai"
                ? "border-blue-500 text-blue-400 font-semibold"
                : "border-transparent text-neutral-400 hover:text-neutral-200"
              }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            AI Intelligence & Audit
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("contacts")}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 transition-colors ${activeTab === "contacts"
                ? "border-blue-500 text-blue-400 font-semibold"
                : "border-transparent text-neutral-400 hover:text-neutral-200"
              }`}
          >
            <Tag className="h-3.5 w-3.5" />
            Contacts
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("timeline")}
            className={`flex items-center gap-1.5 pb-2.5 px-3 text-xs font-medium border-b-2 transition-colors ${activeTab === "timeline"
                ? "border-blue-500 text-blue-400 font-semibold"
                : "border-transparent text-neutral-400 hover:text-neutral-200"
              }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Timeline & Notes
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {activeTab === "ai" ? (
            <div className="space-y-4">
              {(() => {
                const breakdown =
                  (Array.isArray(lead.scoreBreakdown) ? lead.scoreBreakdown : null) ??
                  (Array.isArray(lead.customData?.scoreBreakdown)
                    ? (lead.customData.scoreBreakdown as NonNullable<Lead["scoreBreakdown"]>)
                    : null);
                const healthScore =
                  typeof lead.websiteHealthScore === "number"
                    ? lead.websiteHealthScore
                    : typeof lead.customData?.websiteHealthScore === "number"
                      ? lead.customData.websiteHealthScore
                      : null;
                const predScore =
                  typeof lead.predictionScore === "number"
                    ? lead.predictionScore
                    : typeof lead.customData?.predictionScore === "number"
                      ? lead.customData.predictionScore
                      : null;
                const review = lead.auditReview ?? (typeof lead.customData?.auditReview === "string" ? lead.customData.auditReview : null);

                if (!breakdown || breakdown.length === 0) return null;
                return (
                  <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowBreakdown((prev) => !prev)}
                      className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-neutral-900 transition-colors"
                    >
                      <div>
                        <p className="text-xs font-semibold text-white flex items-center gap-2">
                          <span>View SEO &amp; Score Breakdown</span>
                          {healthScore !== null && (
                            <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px]">
                              Health: {healthScore}/100
                            </Badge>
                          )}
                          {predScore !== null && (
                            <Badge variant="outline" className="border-blue-500/30 bg-blue-500/10 text-blue-400 text-[10px]">
                              ML Score: {predScore}%
                            </Badge>
                          )}
                        </p>
                        {review && (
                          <p className="text-[11px] text-neutral-400 mt-0.5">{review}</p>
                        )}
                      </div>
                      {showBreakdown ? (
                        <ChevronUp className="h-4 w-4 text-neutral-400 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-neutral-400 shrink-0" />
                      )}
                    </button>
                    {showBreakdown && (
                      <div className="divide-y divide-neutral-800 border-t border-neutral-800">
                        {breakdown.map((item, idx) => (
                          <div key={`${item.category}-${idx}`} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                {item.passed ? (
                                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                ) : (
                                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                )}
                                <span className="font-medium text-neutral-200">{item.category}</span>
                              </div>
                              <p className="text-[11px] text-neutral-400 pl-5">{item.reason}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge
                                variant="outline"
                                className={
                                  item.passed
                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px]"
                                    : "border-rose-500/30 bg-rose-500/10 text-rose-400 text-[10px]"
                                }
                              >
                                {item.passed ? "Pass" : "Fail"}
                              </Badge>
                              <span className="font-mono text-[11px] text-neutral-300">
                                {item.pointsEarned}/{item.maxPoints}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
              <AiIntelligencePanel lead={lead} onUpdated={onLeadUpdated} />
            </div>
          ) : activeTab === "contacts" ? (
            <LeadContactsPanel leadId={lead.id} />
          ) : (
            <>
              {/* Lead Details Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs p-4 rounded-xl border border-neutral-800 bg-neutral-900/70">
                <div>
                  <span className="text-neutral-500 block mb-0.5">Email</span>
                  {lead.businessEmail ? (
                    <a
                      href={`mailto:${lead.businessEmail}`}
                      className="text-blue-400 hover:underline flex items-center gap-1"
                    >
                      <Mail className="h-3 w-3" /> {lead.businessEmail}
                    </a>
                  ) : (
                    <span className="text-neutral-500">-</span>
                  )}
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Phone</span>
                  {lead.businessPhone ? (
                    <a
                      href={`tel:${lead.businessPhone}`}
                      className="text-neutral-300 hover:underline flex items-center gap-1"
                    >
                      <Phone className="h-3 w-3" /> {lead.businessPhone}
                    </a>
                  ) : (
                    <span className="text-neutral-500">-</span>
                  )}
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Online Profile</span>
                  <div className="flex items-center gap-2">
                    {toSafeHttpUrl(lead.website) && (
                      <a
                        href={toSafeHttpUrl(lead.website)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:underline flex items-center gap-1"
                      >
                        <Globe className="h-3 w-3" /> Web
                      </a>
                    )}
                    {toSafeHttpUrl(lead.facebookUrl) && (
                      <a
                        href={toSafeHttpUrl(lead.facebookUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 hover:underline flex items-center gap-1"
                      >
                        <Facebook className="h-3 w-3" /> FB
                      </a>
                    )}
                    {!toSafeHttpUrl(lead.website) && !toSafeHttpUrl(lead.facebookUrl) && (
                      <span className="text-neutral-500">-</span>
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-neutral-500 block mb-0.5">Domain</span>
                  <span className="font-mono text-[11px] text-neutral-400">
                    {lead.normalizedDomain || "None"}
                  </span>
                </div>
              </div>

              {/* Add Activity / Note Form */}
              <div className="border border-neutral-800 rounded-xl p-4 bg-neutral-900/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-200">
                    Log New Interaction
                  </span>
                  <div className="flex items-center gap-1">
                    {(["NOTE", "CALL", "FOLLOW_UP"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setActivityType(t)}
                        className={`px-2.5 py-1 text-[11px] rounded-md font-medium transition-colors ${activityType === t
                            ? "bg-blue-600 text-white"
                            : "text-neutral-400 hover:bg-neutral-800 hover:text-white"
                          }`}
                      >
                        {t === "NOTE" ? "Note" : t === "CALL" ? "Call" : "Task"}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleAddActivity} className="space-y-2.5">
                  <Input
                    placeholder={
                      activityType === "NOTE"
                        ? "Note title (e.g., Reviewed their website)"
                        : activityType === "CALL"
                          ? "Call summary (e.g., Reached CEO)"
                          : "Task (e.g., Follow-up with proposal)"
                    }
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="text-xs h-8 bg-neutral-950 border-neutral-800 text-neutral-100"
                    required
                  />

                  <Textarea
                    placeholder="Add details, discussion points or notes..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="text-xs min-h-[60px] bg-neutral-950 border-neutral-800 text-neutral-100"
                  />

                  {activityType === "FOLLOW_UP" && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-neutral-400">Due Date:</span>
                      <Input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="text-xs h-8 w-auto bg-neutral-950 border-neutral-800 text-neutral-100"
                      />
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <Button
                      type="submit"
                      size="sm"
                      disabled={isSubmitting || !title.trim()}
                      className="text-xs h-7 bg-blue-600 hover:bg-blue-500 text-white"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          Logging...
                        </>
                      ) : (
                        <>
                          <Plus className="mr-1 h-3 w-3" />
                          Log Interaction
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              </div>

              {/* Reverse Chronological Activity Feed */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-blue-400" />
                  Activity History & Audit Trail
                </h3>

                {isLoading ? (
                  <div className="p-6 text-center text-xs text-neutral-500">
                    <Loader2 className="h-4 w-4 animate-spin mx-auto mb-1 text-blue-500" />
                    Loading timeline...
                  </div>
                ) : activities.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-500 border border-neutral-800 border-dashed rounded-lg">
                    No activity records logged yet. Add your first note above.
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[1px] before:bg-neutral-800">
                    {activities.map((act) => (
                      <div key={act.id} className="relative group text-xs">
                        <div className="absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-neutral-950 border border-neutral-700 flex items-center justify-center">
                          {getActivityIcon(act.type)}
                        </div>

                        <div className="p-3 rounded-lg border border-neutral-800 bg-neutral-900/60 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-neutral-200">
                              {act.title}
                            </span>
                            <span className="text-[10px] text-neutral-500">
                              {new Date(act.createdAt).toLocaleString(undefined, {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>

                          {act.content && (
                            <p className="text-neutral-400 text-[11px] leading-relaxed">
                              {act.content}
                            </p>
                          )}

                          {act.type === "FOLLOW_UP" && (
                            <div className="pt-1 flex items-center justify-between text-[11px]">
                              <span
                                className={
                                  act.dueDate && new Date(act.dueDate) < new Date() && !act.isCompleted
                                    ? "text-rose-400 font-medium"
                                    : "text-neutral-500"
                                }
                              >
                                Due: {act.dueDate ? new Date(act.dueDate).toLocaleDateString() : "No date"}
                              </span>

                              <button
                                type="button"
                                onClick={() => handleToggle(act.id)}
                                className={`flex items-center gap-1 font-medium cursor-pointer ${act.isCompleted ? "text-emerald-400" : "text-neutral-400 hover:text-white"
                                  }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {act.isCompleted ? "Completed" : "Mark Done"}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
