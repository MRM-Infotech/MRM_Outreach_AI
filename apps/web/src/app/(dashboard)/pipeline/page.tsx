"use client";

import React, { useState, useEffect } from "react";
import {
  Kanban,
  Plus,
  Loader2,
  ExternalLink,
  Mail,
  MapPin,
  Tag,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import { getLeads, updateLeadStage, Lead } from "@/lib/leads-api";
import { LeadDetailSheet } from "@/components/leads/lead-detail-sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const KANBAN_STAGES: { key: Lead["status"]; title: string; color: string }[] = [
  { key: "NEW", title: "New Prospects", color: "border-blue-500" },
  { key: "QUALIFIED", title: "Qualified", color: "border-emerald-500" },
  { key: "CONTACTED", title: "Contacted", color: "border-purple-500" },
  { key: "REPLIED", title: "Replied / Engaged", color: "border-amber-500" },
  { key: "CONVERTED", title: "Converted / Won", color: "border-teal-500" },
  { key: "NOT_INTERESTED", title: "Not Interested", color: "border-zinc-400" },
];

export default function PipelinePage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const fetchPipelineLeads = async () => {
    setIsLoading(true);
    try {
      const res = await getLeads({ limit: 100 });
      setLeads(res.data);
    } catch (e: any) {
      toast.error("Failed to load pipeline leads");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPipelineLeads();
  }, []);

  const handleStageChange = async (leadId: string, newStatus: Lead["status"]) => {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.status === newStatus) return;

    // Optimistic UI Update
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
    );

    try {
      await updateLeadStage(leadId, newStatus);
      toast.success(`Moved "${lead.businessName}" to ${newStatus}`);
    } catch (e: any) {
      toast.error("Failed to update stage");
      fetchPipelineLeads(); // Rollback on failure
    }
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("text/plain", id);
    setDraggingId(id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, stage: Lead["status"]) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    setDraggingId(null);
    if (id) {
      handleStageChange(id, stage);
    }
  };

  return (
    <div className="space-y-6">
      <Toaster richColors position="top-right" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Lead Pipeline</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Visual Kanban stage progression with automatic timeline activity recording.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="px-3 py-1">
            {leads.length} Total Prospects
          </Badge>
        </div>
      </div>

      {/* Horizontal Scrollable Kanban Columns */}
      <div className="flex gap-4 overflow-x-auto pb-6 pt-1 select-none">
        {KANBAN_STAGES.map((col) => {
          const colLeads = leads.filter((l) => l.status === col.key);

          return (
            <div
              key={col.key}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, col.key)}
              className="flex-shrink-0 w-80 bg-zinc-100/70 dark:bg-zinc-900/40 rounded-xl p-3 border border-zinc-200 dark:border-zinc-800 flex flex-col max-h-[calc(100vh-210px)]"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-3 px-1 border-b border-zinc-200 dark:border-zinc-800 mb-3">
                <div className="flex items-center gap-2">
                  <div className={`w-2.5 h-2.5 rounded-full border-2 ${col.color}`} />
                  <span className="font-semibold text-xs text-zinc-800 dark:text-zinc-200">
                    {col.title}
                  </span>
                </div>
                <Badge variant="outline" className="text-[11px] h-5 px-1.5 font-mono">
                  {colLeads.length}
                </Badge>
              </div>

              {/* Cards Container */}
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
                {isLoading ? (
                  <div className="p-8 text-center text-xs text-zinc-400">
                    <Loader2 className="h-4 w-4 animate-spin mx-auto text-blue-600 mb-1" />
                    Loading...
                  </div>
                ) : colLeads.length === 0 ? (
                  <div className="h-24 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-lg flex items-center justify-center text-zinc-400 text-xs">
                    Drop prospects here
                  </div>
                ) : (
                  colLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, lead.id)}
                      onClick={() => {
                        setSelectedLead(lead);
                        setIsDetailOpen(true);
                      }}
                      className={`p-3.5 bg-white dark:bg-zinc-950 rounded-lg border border-zinc-200 dark:border-zinc-800 shadow-xs hover:border-zinc-400 dark:hover:border-zinc-700 transition-all cursor-grab active:cursor-grabbing space-y-2 ${
                        draggingId === lead.id ? "opacity-40" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-semibold text-xs text-zinc-900 dark:text-zinc-100 hover:text-blue-600 line-clamp-1">
                          {lead.businessName}
                        </span>

                        {/* Quick Stage Move Dropdown (accessibility) */}
                        <select
                          value={lead.status}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            handleStageChange(lead.id, e.target.value as Lead["status"])
                          }
                          className="text-[10px] bg-transparent text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 border-0 cursor-pointer focus:outline-none"
                        >
                          {KANBAN_STAGES.map((s) => (
                            <option key={s.key} value={s.key}>
                              → {s.title}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="text-[11px] text-zinc-500 space-y-1">
                        {lead.businessEmail && (
                          <div className="flex items-center gap-1.5 truncate">
                            <Mail className="h-3 w-3 text-zinc-400 shrink-0" />
                            <span className="truncate">{lead.businessEmail}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[10px] text-zinc-400 pt-1">
                          <span className="truncate max-w-[120px]">
                            {lead.businessCategory || "General"}
                          </span>
                          <span className="truncate max-w-[100px]">
                            {lead.location || "Remote"}
                          </span>
                        </div>
                      </div>

                      {lead.problem && (
                        <p className="text-[10px] text-amber-600 dark:text-amber-400 line-clamp-1 bg-amber-50/50 dark:bg-amber-950/20 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-900">
                          {lead.problem}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Lead Detail & Activity Timeline Drawer */}
      <LeadDetailSheet
        lead={selectedLead}
        open={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        onLeadUpdated={fetchPipelineLeads}
      />
    </div>
  );
}
