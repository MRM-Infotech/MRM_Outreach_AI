'use client';

import React, { useEffect, useState } from 'react';
import {
  getAnalysisOverview,
  AnalysisOverview,
  LeadWithAnalysis,
  runLeadAiAnalysis,
} from '@/lib/analysis-api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { LeadDetailSheet } from '@/components/leads/lead-detail-sheet';
import {
  Sparkles,
  Search,
  Globe,
  Gauge,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Cpu,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import { toast } from 'sonner';

export function AnalysisHubView() {
  const [data, setData] = useState<AnalysisOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [analyzingLeadId, setAnalyzingLeadId] = useState<string | null>(null);
  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const res = await getAnalysisOverview();
      setData(res);
    } catch (err) {
      console.error('Failed to load analysis overview:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleQuickAnalyze = async (leadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setAnalyzingLeadId(leadId);
      await runLeadAiAnalysis(leadId, true);
      toast.success('AI Audit completed!');
      await loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to analyze lead');
    } finally {
      setAnalyzingLeadId(null);
    }
  };

  const openLeadDrawer = (lead: LeadWithAnalysis) => {
    setSelectedLead(lead);
    setIsSheetOpen(true);
  };

  const filteredLeads = (data?.leads || []).filter((l) => {
    const q = searchQuery.toLowerCase();
    return (
      l.businessName.toLowerCase().includes(q) ||
      (l.businessCategory && l.businessCategory.toLowerCase().includes(q)) ||
      (l.location && l.location.toLowerCase().includes(q))
    );
  });

  const metrics = data?.metrics || {
    totalLeads: 0,
    totalAnalyzed: 0,
    totalPending: 0,
    avgSeoScore: 0,
    highPriorityCount: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
              <Sparkles className="h-4 w-4" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-neutral-100">AI Intelligence Hub</h1>
          </div>
          <p className="text-sm text-neutral-400 mt-1">
            Automated Website Audit, Gemini 2.0 Business Intelligence, and High-Converting Value Angles.
          </p>
        </div>
      </div>

      {/* Colorful 4-KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Analyzed Leads */}
        <Card className="border-neutral-800 bg-neutral-900/80 p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500" />
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Analyzed Prospects</span>
            <div className="p-1.5 rounded-md bg-indigo-500/10 text-indigo-400">
              <Cpu className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{metrics.totalAnalyzed}</div>
          <div className="text-[11px] text-neutral-500 mt-1">{metrics.totalLeads} total prospects</div>
        </Card>

        {/* High-Opportunity Leads */}
        <Card className="border-neutral-800 bg-neutral-900/80 p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-amber-500" />
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>High-Priority Needs</span>
            <div className="p-1.5 rounded-md bg-amber-500/10 text-amber-400">
              <Sparkles className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">{metrics.highPriorityCount}</div>
          <div className="text-[11px] text-neutral-500 mt-1">Prime candidates for outreach</div>
        </Card>

        {/* Average SEO Score */}
        <Card className="border-neutral-800 bg-neutral-900/80 p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500" />
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Avg. SEO Score</span>
            <div className="p-1.5 rounded-md bg-emerald-500/10 text-emerald-400">
              <Gauge className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-400">{metrics.avgSeoScore}/100</div>
          <div className="text-[11px] text-neutral-500 mt-1">Across audited prospect sites</div>
        </Card>

        {/* Pending Audit Leads */}
        <Card className="border-neutral-800 bg-neutral-900/80 p-4 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Pending Audits</span>
            <div className="p-1.5 rounded-md bg-blue-500/10 text-blue-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold text-blue-400">{metrics.totalPending}</div>
          <div className="text-[11px] text-neutral-500 mt-1">Ready for 1-click scan</div>
        </Card>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
          <Input
            placeholder="Search business, industry, location..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-neutral-900 border-neutral-800 text-neutral-100 placeholder:text-neutral-500 focus-visible:ring-indigo-500"
          />
        </div>
      </div>

      {/* Main Analysis Table */}
      <Card className="border-neutral-800 bg-neutral-900/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-neutral-300">
            <thead className="bg-neutral-950/60 text-xs uppercase text-neutral-400 border-b border-neutral-800">
              <tr>
                <th className="px-4 py-3 font-semibold">Business Prospect</th>
                <th className="px-4 py-3 font-semibold">Website & Audit</th>
                <th className="px-4 py-3 font-semibold">SEO & Performance</th>
                <th className="px-4 py-3 font-semibold">Key Detected Need</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-neutral-500">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-indigo-400 mb-2" />
                    Loading intelligence data...
                  </td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-neutral-500">
                    No leads found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const latestAudit = lead.websiteAudits?.[0] || lead.aiAnalyses?.[0]?.websiteAudit;
                  const latestAnalysis = lead.aiAnalyses?.[0];
                  const isAuditing = analyzingLeadId === lead.id;

                  return (
                    <tr
                      key={lead.id}
                      onClick={() => openLeadDrawer(lead)}
                      className="hover:bg-neutral-800/40 cursor-pointer transition-colors"
                    >
                      {/* Business Info */}
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-white">{lead.businessName}</div>
                        <div className="text-xs text-neutral-400 flex items-center gap-1.5 mt-0.5">
                          <span>{lead.businessCategory || 'General'}</span>
                          {lead.location && (
                            <>
                              <span>•</span>
                              <span>{lead.location}</span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Website */}
                      <td className="px-4 py-3.5">
                        {lead.website ? (
                          <a
                            href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center text-xs text-blue-400 hover:underline max-w-[180px] truncate"
                          >
                            <Globe className="mr-1 h-3.5 w-3.5 shrink-0" />
                            {lead.website.replace(/^https?:\/\//, '')}
                            <ExternalLink className="ml-1 h-2.5 w-2.5 shrink-0 opacity-70" />
                          </a>
                        ) : (
                          <Badge variant="outline" className="text-[11px] border-amber-900/50 text-amber-400 bg-amber-950/20">
                            No Website
                          </Badge>
                        )}
                      </td>

                      {/* SEO & Performance */}
                      <td className="px-4 py-3.5">
                        {latestAudit ? (
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-950 text-indigo-300 border border-indigo-800">
                              SEO: {latestAudit.seoScore ?? 0}
                            </span>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                                (latestAudit.performanceScore || 0) >= 80
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                  : 'bg-amber-950 text-amber-300 border border-amber-800'
                              }`}
                            >
                              Perf: {latestAudit.performanceScore ?? 0}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-neutral-500 italic">Not audited</span>
                        )}
                      </td>

                      {/* Key Need */}
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="text-xs text-neutral-300 truncate">
                          {latestAnalysis?.identifiedProblems?.[0] ||
                            lead.problem ||
                            'Website redesign & booking automation'}
                        </p>
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => handleQuickAnalyze(lead.id, e)}
                          disabled={isAuditing}
                          className="text-xs h-7 border-indigo-700/50 bg-indigo-950/30 text-indigo-200 hover:bg-indigo-900/50"
                        >
                          {isAuditing ? (
                            <>
                              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                              Scanning...
                            </>
                          ) : latestAnalysis ? (
                            'View Report'
                          ) : (
                            <>
                              <Sparkles className="mr-1 h-3 w-3 text-amber-300" />
                              Analyze
                            </>
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Lead Detail Sheet with AI Intelligence Tab */}
      {selectedLead && (
        <LeadDetailSheet
          lead={selectedLead}
          open={isSheetOpen}
          onOpenChange={(open) => {
            setIsSheetOpen(open);
            if (!open) loadData();
          }}
          onLeadUpdated={loadData}
        />
      )}
    </div>
  );
}
