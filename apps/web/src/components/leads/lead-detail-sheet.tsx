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

interface LeadDetailSheetProps {
  lead: Lead | null;
  open: boolean;
  onClose: () => void;
  onLeadUpdated?: () => void;
}

export function LeadDetailSheet({
  lead,
  open,
  onClose,
  onLeadUpdated,
}: LeadDetailSheetProps) {
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Form State
  const [activityType, setActivityType] = useState<"NOTE" | "CALL" | "FOLLOW_UP">("NOTE");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchActivities = async () => {
    if (!lead) return;
    setIsLoading(true);
    try {
      const data = await getLeadActivities(lead.id);
      setActivities(data);
    } catch (e: any) {
      toast.error("Failed to load timeline");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (lead && open) {
      fetchActivities();
    }
  }, [lead?.id, open]);

  if (!open || !lead) return null;

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }

    setIsSubmitting(true);
    try {
      await createLeadActivity(lead.id, {
        type: activityType,
        title,
        content: content.trim() || undefined,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
      });
      toast.success(`${activityType === "NOTE" ? "Note" : activityType === "CALL" ? "Call Log" : "Follow-up"} added!`);
      setTitle("");
      setContent("");
      setDueDate("");
      fetchActivities();
      if (onLeadUpdated) onLeadUpdated();
    } catch (err: any) {
      toast.error("Failed to add activity");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (activityId: string) => {
    try {
      await toggleActivityComplete(activityId);
      setActivities((prev) =>
        prev.map((a) => (a.id === activityId ? { ...a, isCompleted: !a.isCompleted } : a))
      );
    } catch (e) {
      toast.error("Failed to update status");
    }
  };

  const getActivityIcon = (type: LeadActivity["type"]) => {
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
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="relative z-50 w-full max-w-xl bg-white dark:bg-zinc-950 border-l border-zinc-200 dark:border-zinc-800 h-full flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 truncate max-w-[340px]">
                {lead.businessName}
              </h2>
              <Badge variant="outline">{lead.status}</Badge>
            </div>
            <p className="text-xs text-zinc-500 mt-1 flex items-center gap-2">
              <span>{lead.businessCategory || "General Industry"}</span>
              <span>•</span>
              <span>{lead.location || "Remote"}</span>
            </p>
          </div>

          <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Quick Details Box */}
          <div className="grid grid-cols-2 gap-3 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 text-xs">
            <div>
              <span className="text-zinc-400 block mb-0.5">Contact Email</span>
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                {lead.businessEmail || "No email"}
              </span>
            </div>
            <div>
              <span className="text-zinc-400 block mb-0.5">Phone</span>
              <span className="font-medium text-zinc-800 dark:text-zinc-200">
                {lead.businessPhone || "No phone"}
              </span>
            </div>
            <div>
              <span className="text-zinc-400 block mb-0.5">Online Presence</span>
              <div className="flex items-center gap-2">
                {lead.website && (
                  <a
                    href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 hover:underline flex items-center gap-1"
                  >
                    <Globe className="h-3 w-3" /> Website
                  </a>
                )}
                {lead.facebookUrl && (
                  <a
                    href={lead.facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-500 hover:underline flex items-center gap-1"
                  >
                    <Facebook className="h-3 w-3" /> FB
                  </a>
                )}
                {!lead.website && !lead.facebookUrl && (
                  <span className="text-zinc-400">-</span>
                )}
              </div>
            </div>
            <div>
              <span className="text-zinc-400 block mb-0.5">Domain Normalization</span>
              <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                {lead.normalizedDomain || "None"}
              </span>
            </div>
          </div>

          {lead.problem && (
            <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-950 text-xs">
              <span className="font-semibold text-amber-900 dark:text-amber-300 block mb-1">
                Observed Pain Point / Problem
              </span>
              <p className="text-amber-800 dark:text-amber-200">{lead.problem}</p>
            </div>
          )}

          {/* Add Activity / Note Form (Twenty CRM timeline design) */}
          <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 bg-white dark:bg-zinc-950 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Log New Interaction
              </span>
              <div className="flex items-center gap-1">
                {(["NOTE", "CALL", "FOLLOW_UP"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActivityType(t)}
                    className={`px-2.5 py-1 text-[11px] rounded-md font-medium transition-colors ${
                      activityType === t
                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                        : "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900"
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
                    ? "Summary title (e.g. Discussed pricing objections)"
                    : activityType === "CALL"
                    ? "Call title (e.g. Inbound discovery call with founder)"
                    : "Task title (e.g. Send technical proposal by Friday)"
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-8 text-xs"
              />

              <Textarea
                placeholder="Optional notes or details..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={2}
                className="text-xs"
              />

              {activityType === "FOLLOW_UP" && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-500">Due Date:</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="h-7 text-xs border border-zinc-200 rounded px-2 dark:border-zinc-800"
                  />
                </div>
              )}

              <div className="flex justify-end">
                <Button size="sm" type="submit" disabled={isSubmitting} className="h-7 text-xs gap-1">
                  {isSubmitting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Plus className="h-3 w-3" />
                  )}
                  Record {activityType === "NOTE" ? "Note" : activityType === "CALL" ? "Call" : "Task"}
                </Button>
              </div>
            </form>
          </div>

          {/* Activity Timeline */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Activity History & Audit Trail
            </h3>

            {isLoading ? (
              <div className="p-6 text-center text-xs text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin mx-auto mb-1 text-blue-600" />
                Loading timeline...
              </div>
            ) : activities.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-400 border border-dashed rounded-lg">
                No activity records logged yet. Add your first note or stage transition above.
              </div>
            ) : (
              <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-[1px] before:bg-zinc-200 dark:before:bg-zinc-800">
                {activities.map((act) => (
                  <div key={act.id} className="relative group text-xs">
                    {/* Dot Icon */}
                    <div className="absolute -left-6 top-0.5 h-4 w-4 rounded-full bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 flex items-center justify-center">
                      {getActivityIcon(act.type)}
                    </div>

                    <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {act.title}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {new Date(act.createdAt).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>

                      {act.content && (
                        <p className="text-zinc-600 dark:text-zinc-400 text-[11px] leading-relaxed">
                          {act.content}
                        </p>
                      )}

                      {act.type === "FOLLOW_UP" && (
                        <div className="pt-1 flex items-center justify-between text-[11px]">
                          <span
                            className={
                              act.dueDate && new Date(act.dueDate) < new Date() && !act.isCompleted
                                ? "text-red-500 font-medium"
                                : "text-zinc-400"
                            }
                          >
                            Due: {act.dueDate ? new Date(act.dueDate).toLocaleDateString() : "No date"}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleToggle(act.id)}
                            className={`flex items-center gap-1 font-medium cursor-pointer ${
                              act.isCompleted ? "text-emerald-600" : "text-zinc-500 hover:text-zinc-800"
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
        </div>
      </div>
    </div>
  );
}
