'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Sparkles,
  Loader2,
  Globe,
  Gauge,
  Search,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Cpu,
  Layers,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { runLeadAiAnalysis, AiAnalysisData, WebsiteAuditData } from '@/lib/analysis-api';
import { toast } from 'sonner';

interface AiIntelligencePanelProps {
  lead: {
    id: string;
    businessName: string;
    website?: string | null;
    businessCategory?: string | null;
    problem?: string | null;
    aiSummary?: string | null;
  };
  onUpdated?: () => void;
}

export function AiIntelligencePanel({ lead, onUpdated }: AiIntelligencePanelProps) {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AiAnalysisData | null>(null);
  const [audit, setAudit] = useState<WebsiteAuditData | null>(null);
  const [hasRun, setHasRun] = useState(false);

  const handleRunAnalysis = async (forceFresh = false) => {
    try {
      setLoading(true);
      const res = await runLeadAiAnalysis(lead.id, forceFresh);
      setAnalysis(res.analysis);
      setAudit(res.audit);
      setHasRun(true);
      if (res.cached) {
        toast.info('Loaded cached AI analysis result');
      } else {
        toast.success('AI Website Audit & Business Analysis Completed!');
      }
      if (onUpdated) onUpdated();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to analyze lead');
    } finally {
      setLoading(false);
    }
  };

  const perfScore = audit?.performanceScore ?? null;
  const seoScore = audit?.seoScore ?? null;
  const isMobileReady = audit?.mobileFriendly ?? null;

  return (
    <div className="space-y-5 text-neutral-100">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between p-3.5 rounded-xl border border-blue-500/30 bg-gradient-to-r from-blue-950/40 via-indigo-950/30 to-purple-950/20 shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">AI Intelligence Engine</h4>
            <p className="text-xs text-neutral-400">Gemini-2.0-Flash Audit & Strategy</p>
          </div>
        </div>

        <Button
          onClick={() => handleRunAnalysis(hasRun)}
          disabled={loading}
          size="sm"
          className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-medium text-xs shadow-lg transition-all"
        >
          {loading ? (
            <>
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              Auditing Site...
            </>
          ) : hasRun ? (
            <>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Re-Analyze
            </>
          ) : (
            <>
              <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-300" />
              Run AI Audit & Analysis
            </>
          )}
        </Button>
      </div>

      {/* Website Signals / Score Cards */}
      <div className="grid grid-cols-3 gap-3">
        {/* Performance Score */}
        <Card className="border-neutral-800 bg-neutral-900/90 p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-neutral-400 font-medium">
            <span>Performance</span>
            <Gauge className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold">
            {perfScore !== null ? (
              <span
                className={
                  perfScore >= 80
                    ? 'text-emerald-400'
                    : perfScore >= 60
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }
              >
                {perfScore}
                <span className="text-xs text-neutral-500 font-normal">/100</span>
              </span>
            ) : (
              <span className="text-neutral-600 text-lg">--</span>
            )}
          </div>
          <div className="w-full bg-neutral-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                (perfScore || 0) >= 80
                  ? 'bg-emerald-500'
                  : (perfScore || 0) >= 60
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${perfScore || 0}%` }}
            />
          </div>
        </Card>

        {/* SEO Score */}
        <Card className="border-neutral-800 bg-neutral-900/90 p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-neutral-400 font-medium">
            <span>SEO Score</span>
            <Search className="h-3.5 w-3.5 text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-bold">
            {seoScore !== null ? (
              <span className="text-indigo-400">
                {seoScore}
                <span className="text-xs text-neutral-500 font-normal">/100</span>
              </span>
            ) : (
              <span className="text-neutral-600 text-lg">--</span>
            )}
          </div>
          <div className="w-full bg-neutral-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-500"
              style={{ width: `${seoScore || 0}%` }}
            />
          </div>
        </Card>

        {/* Mobile Ready */}
        <Card className="border-neutral-800 bg-neutral-900/90 p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-neutral-400 font-medium">
            <span>Mobile Ready</span>
            <Smartphone className="h-3.5 w-3.5 text-blue-400" />
          </div>
          <div className="mt-2">
            {isMobileReady !== null ? (
              isMobileReady ? (
                <Badge className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs py-0.5">
                  <CheckCircle2 className="mr-1 h-3 w-3" /> Optimized
                </Badge>
              ) : (
                <Badge className="bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs py-0.5">
                  <AlertCircle className="mr-1 h-3 w-3" /> No Viewport
                </Badge>
              )
            ) : (
              <span className="text-neutral-600 text-sm">Pending</span>
            )}
          </div>
          <div className="text-[10px] text-neutral-500 mt-2 truncate">
            {audit?.url ? (
              <span className="flex items-center gap-1">
                <Globe className="h-3 w-3" /> {audit.url.replace(/^https?:\/\//, '')}
              </span>
            ) : (
              'No URL audited'
            )}
          </div>
        </Card>
      </div>

      {/* AI Business Intelligence Section */}
      <Card className="border-neutral-800 bg-neutral-900/80 p-4 space-y-4">
        {/* Summary Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h5 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Executive Business Summary
            </h5>
            <p className="text-sm text-neutral-200 mt-1 leading-relaxed">
              {analysis?.businessSummary ||
                lead.aiSummary ||
                'Run the AI engine to generate automated business intelligence, audit signals, and customized pitch angles.'}
            </p>
          </div>
          {analysis?.confidenceScore && (
            <Badge className="bg-blue-500/10 text-blue-400 border border-blue-500/30 text-xs shrink-0">
              {Math.round(Number(analysis.confidenceScore) * 100)}% Match
            </Badge>
          )}
        </div>

        {/* Identified Bottlenecks */}
        <div className="space-y-1.5 pt-2 border-t border-neutral-800/80">
          <h5 className="text-xs font-medium text-amber-300/90 flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5" />
            Detected Pain Points & Conversion Gaps:
          </h5>
          <ul className="space-y-1 text-xs text-neutral-300">
            {(analysis?.identifiedProblems || (lead.problem ? [lead.problem] : []))?.map(
              (prob, i) => (
                <li key={i} className="flex items-start gap-2 bg-amber-950/20 p-2 rounded-lg border border-amber-900/30">
                  <span className="text-amber-400 font-bold">•</span>
                  <span>{prob}</span>
                </li>
              )
            )}
            {!analysis?.identifiedProblems && !lead.problem && (
              <li className="text-neutral-500 italic">No bottlenecks detected yet.</li>
            )}
          </ul>
        </div>

        {/* Suggested MRM Services */}
        <div className="space-y-2 pt-2 border-t border-neutral-800/80">
          <h5 className="text-xs font-medium text-indigo-300/90 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5" />
            Recommended MRM InfoTech Solutions:
          </h5>
          <div className="flex flex-wrap gap-1.5">
            {analysis?.suggestedServices?.map((service, i) => (
              <span
                key={i}
                className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-gradient-to-r from-blue-900/40 to-indigo-900/40 text-blue-200 border border-indigo-700/40"
              >
                <ShieldCheck className="mr-1 h-3 w-3 text-indigo-400" />
                {service}
              </span>
            ))}
            {!analysis?.suggestedServices?.length && (
              <span className="text-neutral-500 text-xs italic">
                Services will appear after analysis.
              </span>
            )}
          </div>
        </div>

        {/* Recommended Outreach Angle */}
        {analysis?.recommendedApproach && (
          <div className="bg-neutral-950/60 p-3 rounded-lg border border-neutral-800 space-y-1">
            <span className="text-[11px] font-semibold text-purple-400 uppercase tracking-wider flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> Recommended Outreach Strategy
            </span>
            <p className="text-xs text-neutral-300 leading-normal">
              {analysis.recommendedApproach}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
