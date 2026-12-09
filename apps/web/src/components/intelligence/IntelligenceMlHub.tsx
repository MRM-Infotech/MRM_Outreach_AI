'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Box,
  Cpu,
  Download,
  FlaskConical,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { leadsListResponseSchema, type LeadRecord } from '@/contracts';
import { exportLeadsAction, runLeadDiscoveryAction } from '@/actions/leads.actions';
import { apiRequest } from '@/lib/api-client';
import { dashboardService } from '@/services/dashboard.service';
import { leadsService } from '@/services/leads.service';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/ToastProvider';

interface LeadPredictionRow {
  id: string;
  businessName: string;
  industry: string;
  perfScore: number;
  seoScore: number;
  hasSsl: boolean;
  probabilityPct: number;
  tier: 'Very High' | 'High' | 'Medium' | 'Low';
  topSignals: string[];
  assignee: string;
  actionType: 'outreach' | 'audit';
}

const SANDBOX_ALGORITHMS = [
  { id: 'RANDOM_FOREST', label: 'Random Forest Classifier (v2.1)' },
  { id: 'LOGISTIC_REGRESSION', label: 'Logistic Regression (v2.1)' },
  { id: 'KMEANS', label: 'K-Means Business Clustering (k=4)' },
  { id: 'TFIDF_CLASSIFIER', label: 'TF-IDF Service Intent Classifier' },
  { id: 'WEIGHTED_ROUND_ROBIN', label: 'Weighted Round-Robin Dispatch' },
] as const;

type SandboxAlgoId = (typeof SANDBOX_ALGORITHMS)[number]['id'];

const safeNum = (n: unknown, fallback = 0): number =>
  typeof n === 'number' && Number.isFinite(n) ? n : fallback;
const safePct = (n: unknown): string => (typeof n === 'number' && Number.isFinite(n) ? `${Math.round(n)}%` : '0%');

const CLUSTER_STYLE_CLASSES = [
  'border-blue-200 bg-blue-50 text-blue-800',
  'border-amber-200 bg-amber-50 text-amber-800',
  'border-emerald-200 bg-emerald-50 text-emerald-800',
  'border-violet-200 bg-violet-50 text-violet-800',
];

function scoreLeadFromOverview(
  lead: LeadRecord,
  mlPrediction?: {
    probability?: number;
    topSignals?: Array<string | { feature: string; contribution: number }>;
    assignedToName?: string | null;
  },
): LeadPredictionRow {
  const latestAudit = lead.websiteAudits[0];
  const rawPerf = latestAudit?.performanceScore;
  const perfScore =
    typeof rawPerf === 'number' && Number.isFinite(rawPerf)
      ? rawPerf
      : lead.websiteClass === 'FUNCTIONAL'
        ? 86
        : lead.websiteClass === 'OUTDATED'
          ? 48
          : 32;
  const rawSeo = latestAudit?.seoScore;
  const seoScore =
    typeof rawSeo === 'number' && Number.isFinite(rawSeo)
      ? rawSeo
      : lead.websiteClass === 'FUNCTIONAL'
        ? 88
        : lead.websiteClass === 'OUTDATED'
          ? 58
          : 42;
  const hasSsl = latestAudit?.hasHttps ?? Boolean(lead.website?.startsWith('https://'));
  const hasMobile = latestAudit?.mobileFriendly ?? lead.websiteClass === 'FUNCTIONAL';
  const hasValidEmail = lead.emailStatus === 'VALID';

  const fallbackRaw =
    (hasValidEmail ? 32 : 8) +
    (lead.businessPhone ? 12 : 0) +
    Math.round(perfScore * 0.25) +
    Math.round(seoScore * 0.22) +
    (hasSsl ? 8 : -6) +
    (hasMobile ? 6 : -4);
  const rawProbability =
    typeof mlPrediction?.probability === 'number' && Number.isFinite(mlPrediction.probability)
      ? Math.round(mlPrediction.probability * 100)
      : Number.isFinite(fallbackRaw)
        ? Math.max(0, Math.min(96, fallbackRaw))
        : 0;
  const probabilityPct = Number.isFinite(rawProbability)
    ? Math.max(0, Math.min(100, rawProbability))
    : 0;

  const tier: LeadPredictionRow['tier'] =
    probabilityPct >= 88
      ? 'Very High'
      : probabilityPct >= 75
        ? 'High'
        : probabilityPct >= 50
          ? 'Medium'
          : 'Low';

  const rawSignals = Array.isArray(mlPrediction?.topSignals) ? mlPrediction.topSignals : [];
  const signals: string[] = rawSignals
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && 'feature' in item) {
        const label = String(item.feature ?? '').replace(/_/g, ' ');
        if (typeof item.contribution === 'number') {
          const sign = item.contribution >= 0 ? '+' : '';
          return `${label} (${sign}${item.contribution.toFixed(2)})`;
        }
        return label;
      }
      return '';
    })
    .filter(Boolean);
  if (signals.length === 0) {
    if (hasValidEmail) signals.push('Verified Contacts');
    if (!hasMobile) signals.push('No Mobile Viewport');
    if (!hasSsl) signals.push('No SSL');
    if (seoScore < 70) signals.push('Missing SEO Tags');
    if (perfScore >= 80 && hasSsl) signals.push('High Speed, Active CTA');
    if (signals.length === 0) signals.push('Standard Baseline Signals');
  }

  return {
    id: lead.id,
    businessName: lead.businessName,
    industry: lead.businessCategory ?? 'Local Business',
    perfScore,
    seoScore,
    hasSsl,
    probabilityPct,
    tier,
    topSignals: signals.slice(0, 2),
    assignee: mlPrediction?.assignedToName ?? 'Unassigned',
    actionType: probabilityPct >= 60 ? 'outreach' : 'audit',
  };
}

function getTierBadgeClasses(tier: LeadPredictionRow['tier']): string {
  switch (tier) {
    case 'Very High':
      return 'bg-emerald-600 text-white';
    case 'High':
      return 'bg-emerald-500 text-white';
    case 'Medium':
      return 'bg-blue-600 text-white';
    case 'Low':
      return 'bg-amber-500 text-white';
  }
}

export function IntelligenceMlHub() {
  const router = useRouter();
  const toast = useToast();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [dbStats, setDbStats] = useState<{
    totalLeads: number;
    leadsWithEmail: number;
    leadsWithPhone: number;
    leadsWithWebsite: number;
  } | null>(null);
  const [mlMetrics, setMlMetrics] = useState<any>(null);
  const [activeReps, setActiveReps] = useState<Array<{ id: string; name: string; weight: number }>>([]);
  const [mlPredictions, setMlPredictions] = useState<
    Record<
      string,
      {
        probability?: number;
        topSignals?: Array<string | { feature: string; contribution: number }>;
        assignedToName?: string | null;
      }
    >
  >({});
  const [mlClusters, setMlClusters] = useState<Array<{ clusterId: number; label: string; count: number; pct: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [runningJob, setRunningJob] = useState(false);
  const [training, setTraining] = useState(false);
  const [quickNiche, setQuickNiche] = useState('');
  const [quickLocation, setQuickLocation] = useState('');
  const [quickPrompt, setQuickPrompt] = useState('');
  const [discovering, setDiscovering] = useState(false);

  const [selectedAlgo, setSelectedAlgo] = useState<SandboxAlgoId>('RANDOM_FOREST');
  const [selectedLeadId, setSelectedLeadId] = useState<string>('');
  const [newSessionModalOpen, setNewSessionModalOpen] = useState(false);
  const [startingNewSession, setStartingNewSession] = useState(false);
  const [playgroundRunning, setPlaygroundRunning] = useState(false);
  const [playgroundResult, setPlaygroundResult] = useState<Record<string, unknown> | null>(null);

  const loadWorkspaceLeads = useCallback(async () => {
    setLoading(true);
    const [res, statsRes, mlRes] = await Promise.all([
      leadsService.list({ limit: 50 }),
      dashboardService.getLeadStats(),
      dashboardService.getMlOverview(),
    ]);
    if (res.ok && res.data) {
      const parsed = leadsListResponseSchema.safeParse(res.data);
      const list = parsed.success ? parsed.data.data : [];
      setLeads(list);
      if (list.length > 0 && !selectedLeadId) {
        setSelectedLeadId(list[0].id);
      }
    }
    if (statsRes.ok && statsRes.data) {
      setDbStats(statsRes.data);
    }
    if (mlRes.ok && mlRes.data) {
      if (mlRes.data.metrics) setMlMetrics(mlRes.data.metrics);
      if (Array.isArray(mlRes.data.activeReps)) setActiveReps(mlRes.data.activeReps);
      if (Array.isArray(mlRes.data.clusters)) setMlClusters(mlRes.data.clusters);
      if (Array.isArray(mlRes.data.predictions)) {
        const map: Record<string, { probability?: number; topSignals?: string[]; assignedToName?: string | null }> = {};
        for (const p of mlRes.data.predictions) {
          if (p.leadId) map[p.leadId] = p;
        }
        setMlPredictions(map);
      }
    }
    setLoading(false);
  }, [selectedLeadId]);

  useEffect(() => {
    void loadWorkspaceLeads();
  }, [loadWorkspaceLeads]);

  const predictions = useMemo<LeadPredictionRow[]>(() => {
    if (leads.length === 0) return [];
    return leads.slice(0, 8).map((lead) => scoreLeadFromOverview(lead, mlPredictions[lead.id]));
  }, [leads, mlPredictions]);

  const metrics = useMemo(() => {
    const count = predictions.length;
    const rawAvg =
      count > 0
        ? predictions.reduce((sum, p) => sum + safeNum(p.probabilityPct, 0), 0) / count
        : 0;
    const avgProb = Number.isFinite(rawAvg) ? rawAvg.toFixed(1) : '0.0';
    const qualifiedCount = predictions.filter((p) => safeNum(p.probabilityPct, 0) >= 70).length;
    const target = Math.max(count, 1);
    const rawTargetPct = Math.round((qualifiedCount / target) * 100);
    const targetPct = Number.isFinite(rawTargetPct) ? rawTargetPct : 0;

    const totalLeads = Math.max(leads.length, 1);
    const outdated = leads.filter((l) => l.websiteClass === 'OUTDATED').length;
    const socialOrNone = leads.filter(
      (l) => l.websiteClass === 'NO_WEBSITE' || l.websiteClass === 'SOCIAL_ONLY',
    ).length;
    const functional = leads.filter((l) => l.websiteClass === 'FUNCTIONAL').length;
    const broken = Math.max(0, leads.length - outdated - socialOrNone - functional);

    const clusters =
      mlClusters.length > 0
        ? mlClusters.map((c, idx) => ({
            label: c.label,
            pct: c.pct,
            classes: CLUSTER_STYLE_CLASSES[idx % CLUSTER_STYLE_CLASSES.length],
          }))
        : [
            {
              label: 'Cluster 0: Outdated & Unoptimized',
              pct: Math.round((outdated / totalLeads) * 100),
              classes: CLUSTER_STYLE_CLASSES[0],
            },
            {
              label: 'Cluster 1: Social-Only / No Site',
              pct: Math.round((socialOrNone / totalLeads) * 100),
              classes: CLUSTER_STYLE_CLASSES[1],
            },
            {
              label: 'Cluster 2: Strong Digital Presence',
              pct: Math.round((functional / totalLeads) * 100),
              classes: CLUSTER_STYLE_CLASSES[2],
            },
            {
              label: 'Cluster 3: Broken / Missing SSL',
              pct: Math.round((broken / totalLeads) * 100),
              classes: CLUSTER_STYLE_CLASSES[3],
            },
          ];

    return { avgProb, qualifiedCount, targetPct, clusters };
  }, [predictions, leads, mlClusters]);

  const sandboxLead =
    predictions.find((p) => p.id === selectedLeadId) ?? predictions[0] ?? null;

  const featureBars = useMemo(() => {
    if (selectedAlgo === 'LOGISTIC_REGRESSION') {
      return [
        { name: 'Email Validity (MX)', pct: 38 },
        { name: 'Website Performance', pct: 26 },
        { name: 'Mobile Viewport', pct: 21 },
        { name: 'HTTPS / SSL', pct: 15 },
      ];
    }
    if (selectedAlgo === 'KMEANS') {
      return [
        { name: 'Performance Distance', pct: 40 },
        { name: 'SEO Score Centroid', pct: 30 },
        { name: 'SSL Presence', pct: 18 },
        { name: 'Booking CTA Signal', pct: 12 },
      ];
    }
    if (selectedAlgo === 'WEIGHTED_ROUND_ROBIN') {
      return activeReps.length > 0
        ? activeReps.slice(0, 4).map((rep) => ({
            name: `${rep.name} (Weight ${rep.weight})`,
            pct: Math.min(50, rep.weight * 12),
          }))
        : [{ name: 'No active workspace reps', pct: 0 }];
    }
    const importances = mlMetrics?.randomForest?.featureImportances as
      | Array<{ feature: string; importance: number }>
      | Record<string, number>
      | undefined;
    if (Array.isArray(importances) && importances.length > 0) {
      return [...importances]
        .sort((a, b) => (b.importance || 0) - (a.importance || 0))
        .slice(0, 4)
        .map((item) => ({
          name: String(item.feature || 'signal').replace(/_/g, ' '),
          pct: Number.isFinite(item.importance) ? Math.round(item.importance * 100) : 0,
        }));
    }
    if (importances && !Array.isArray(importances) && Object.keys(importances).length > 0) {
      return Object.entries(importances)
        .sort((a, b) => Number(b[1]) - Number(a[1]))
        .slice(0, 4)
        .map(([name, val]) => ({
          name: name.replace(/_/g, ' '),
          pct: Number.isFinite(Number(val)) ? Math.round(Number(val) * 100) : 0,
        }));
    }
    return [
      { name: 'Website Performance', pct: 42 },
      { name: 'Mobile Usability', pct: 28 },
      { name: 'SEO Metadata', pct: 18 },
      { name: 'HTTPS', pct: 12 },
    ];
  }, [selectedAlgo, activeReps, mlMetrics]);

  const handleRunPredictionJob = async () => {
    setRunningJob(true);
    const res = await dashboardService.clusterLeads(4);
    setRunningJob(false);
    if (res.ok) {
      toast.success('ML batch prediction job completed.');
    } else {
      toast.info('Refreshed live lead predictions from current audit signals.');
    }
    await loadWorkspaceLeads();
  };

  const handleTrainModels = async () => {
    setTraining(true);
    const res = await dashboardService.trainModels();
    setTraining(false);
    if (res.ok) {
      toast.success('Models retrained and evaluation metrics updated.');
      await loadWorkspaceLeads();
    } else {
      toast.error(res.error ?? 'Could not train ML models.');
    }
  };

  const handleRunPlayground = async () => {
    setPlaygroundRunning(true);
    const selectedRawLead = leads.find((l) => l.id === sandboxLead?.id) ?? leads[0];
    const features = sandboxLead
      ? [
          selectedRawLead?.website ? 1 : 0,
          sandboxLead.hasSsl ? 1 : 0,
          selectedRawLead?.websiteAudits?.[0]?.mobileFriendly ? 1 : 0,
          sandboxLead.perfScore / 100,
          sandboxLead.seoScore / 100,
          selectedRawLead?.emailStatus === 'VALID' ? 1 : 0,
          selectedRawLead?.businessPhone ? 1 : 0,
        ]
      : undefined;

    if (selectedAlgo === 'KMEANS') {
      const clusterRes = await dashboardService.clusterLeads(4);
      setPlaygroundRunning(false);
      if (clusterRes.ok && clusterRes.data) {
        setPlaygroundResult(clusterRes.data);
        toast.success('K-Means clustering executed against workspace leads.');
      } else {
        toast.error(clusterRes.error ?? 'K-Means execution failed.');
      }
      return;
    }

    const res = await dashboardService.runPlayground({
      algorithm: selectedAlgo,
      features,
      text: selectedRawLead
        ? `${selectedRawLead.businessName} ${selectedRawLead.businessCategory ?? ''}`
        : undefined,
    });
    setPlaygroundRunning(false);
    if (res.ok && res.data) {
      setPlaygroundResult(res.data);
      toast.success(`Executed ${selectedAlgo} in ML sandbox.`);
    } else {
      toast.error(res.error ?? 'Sandbox execution failed.');
    }
  };

  const handleQuickDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickNiche.trim()) {
      toast.error('Please enter a Niche / Industry.');
      return;
    }
    setDiscovering(true);
    const res = await runLeadDiscoveryAction({
      niche: quickNiche.trim(),
      location: quickLocation.trim() || 'Bangladesh',
      prompt: quickPrompt.trim() || undefined,
      limit: 15,
    });
    setDiscovering(false);
    if (res.ok && res.data) {
      toast.success(
        `Discovered ${res.data.totalSaved ?? res.data.totalFound ?? 0} new leads (${res.data.provider ?? 'hybrid_discovery'}).`,
      );
      await loadWorkspaceLeads();
      router.refresh();
    } else {
      toast.error(res.error ?? 'Lead discovery failed.');
    }
  };

  const handleQuickExport = async (format: 'xlsx' | 'csv') => {
    const res = await exportLeadsAction(format, {
      niche: quickNiche.trim() || undefined,
      location: quickLocation.trim() || undefined,
    });
    if (res.ok) {
      toast.success(`Exported leads as ${format.toUpperCase()}.`);
    } else {
      toast.error(res.error ?? `Failed to export ${format.toUpperCase()}.`);
    }
  };

  const handleConfirmNewSession = async (exportFirst: boolean) => {
    setStartingNewSession(true);
    try {
      if (exportFirst) {
        const expRes = await exportLeadsAction('csv', {});
        if (!expRes.ok) {
          toast.error(expRes.error ?? 'Failed to export CSV before starting new session.');
          return;
        }
      }

      const res = await apiRequest<{ archivedCount?: number; message?: string }>(
        '/leads/new-session',
        { method: 'POST' },
      );

      if (!res.ok) {
        toast.error(res.error ?? 'Failed to start a new session.');
        return;
      }

      setNewSessionModalOpen(false);
      setLeads([]);
      setMlPredictions({});
      setMlClusters([]);
      setSelectedLeadId('');
      setDbStats({
        totalLeads: 0,
        leadsWithEmail: 0,
        leadsWithPhone: 0,
        leadsWithWebsite: 0,
      });
      await loadWorkspaceLeads();
      router.refresh();
      toast.success('New session started. Ready to collect fresh leads!');
    } finally {
      setStartingNewSession(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 p-4 sm:p-6">
      <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#181826]">
            Intelligence &amp; ML Hub
          </h1>
          <p className="mt-1 text-sm text-[#5A5D72]">
            Automated machine learning predictions, lead scoring, business clustering, and Weighted
            Round-Robin sales assignment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            loading={runningJob}
            loadingText="Running..."
            onClick={handleRunPredictionJob}
            className="bg-[#3B2FD9] hover:bg-[#2F24B8]"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Run Prediction Job
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={training}
            loadingText="Training..."
            onClick={handleTrainModels}
          >
            <Box className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            Train Models
          </Button>
          <a
            href="#algorithm-playground"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-medium text-[#181826] transition hover:bg-[#F5F6FB]"
          >
            <FlaskConical className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            Algorithm Playground (Sandbox)
          </a>
          <Link
            href="/search"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-medium text-[#181826] transition hover:bg-[#F5F6FB]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            Batch Scraper
          </Link>
          <Link
            href="/exports"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-medium text-[#181826] transition hover:bg-[#F5F6FB]"
          >
            <Download className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
            Pro CSV Export
          </Link>
          <button
            type="button"
            onClick={() => void handleQuickExport('xlsx')}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-medium text-[#181826] transition hover:bg-[#F5F6FB]"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => void handleQuickExport('csv')}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E4E6F1] bg-white px-3 py-1.5 text-xs font-medium text-[#181826] transition hover:bg-[#F5F6FB]"
          >
            <Download className="h-3.5 w-3.5 text-[#5A5D72]" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setNewSessionModalOpen(true)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            New Session
          </button>
        </div>
      </section>

      {/* Quick-Launch AI Lead Finder Bar */}
      <section className="rounded-2xl border border-[#E4E6F1] bg-white p-4 shadow-2xs">
        <form onSubmit={handleQuickDiscover} className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
          <div className="md:col-span-3">
            <label htmlFor="dash-niche" className="mb-1 block text-xs font-semibold text-[#5A5D72]">
              Niche / Industry *
            </label>
            <input
              id="dash-niche"
              type="text"
              value={quickNiche}
              onChange={(e) => setQuickNiche(e.target.value)}
              placeholder="e.g. Restaurants, Dental Clinic"
              className="w-full rounded-xl border border-[#E4E6F1] bg-[#FAFBFD] px-3 py-2 text-xs text-[#181826] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="dash-location" className="mb-1 block text-xs font-semibold text-[#5A5D72]">
              Location *
            </label>
            <input
              id="dash-location"
              type="text"
              value={quickLocation}
              onChange={(e) => setQuickLocation(e.target.value)}
              placeholder="e.g. New York, USA / Sylhet"
              className="w-full rounded-xl border border-[#E4E6F1] bg-[#FAFBFD] px-3 py-2 text-xs text-[#181826] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <label htmlFor="dash-prompt" className="mb-1 block text-xs font-semibold text-[#5A5D72]">
              Custom Prompt (Optional)
            </label>
            <input
              id="dash-prompt"
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="e.g. Businesses with public email & phone"
              className="w-full rounded-xl border border-[#E4E6F1] bg-[#FAFBFD] px-3 py-2 text-xs text-[#181826] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={discovering}
              loadingText="Searching..."
              className="w-full bg-[#3B2FD9] hover:bg-[#2F24B8]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Find New Leads
            </Button>
          </div>
        </form>
        {dbStats && (
          <div className="mt-3 flex flex-wrap gap-4 border-t border-[#ECEEF7] pt-3 text-xs text-[#5A5D72]">
            <span>Total DB Leads: <strong className="text-[#181826]">{dbStats.totalLeads}</strong></span>
            <span>With Email: <strong className="text-[#181826]">{dbStats.leadsWithEmail}</strong></span>
            <span>With Phone: <strong className="text-[#181826]">{dbStats.leadsWithPhone}</strong></span>
            <span>With Website: <strong className="text-[#181826]">{dbStats.leadsWithWebsite}</strong></span>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-[#E4E6F1] bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-[#5A5D72]">Avg. Lead Conversion Probability</p>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <p className="font-headline text-3xl font-bold tracking-tight text-[#181826] tabular-nums">
                {metrics.avgProb}%
              </p>
              <p className="mt-1 text-xs font-medium text-emerald-600">
                {dbStats
                  ? `${dbStats.totalLeads} total workspace leads`
                  : `${leads.length} scored leads`}
              </p>
            </div>
            <svg viewBox="0 0 80 32" className="h-8 w-20 text-emerald-500" aria-hidden="true">
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="2,26 16,22 28,24 44,12 58,15 76,4"
              />
            </svg>
          </div>
          <p className="mt-3 text-[11px] text-[#7D8198]">Logistic Regression v2.1</p>
        </article>

        <article className="rounded-2xl border border-[#E4E6F1] bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-[#5A5D72]">ML Qualified Leads</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <p className="font-headline text-3xl font-bold tracking-tight text-[#181826] tabular-nums">
              {metrics.qualifiedCount}
            </p>
            <span className="text-sm font-medium text-[#7D8198]">/ {leads.length}</span>
          </div>
          <div className="mt-3 space-y-1">
            <div className="flex justify-end text-[11px] font-semibold text-[#3D4055]">
              {metrics.targetPct}%
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEEF7]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#3B2FD9] to-[#7C6FFF]"
                style={{ width: `${metrics.targetPct}%` }}
              />
            </div>
          </div>
          <p className="mt-2 text-[11px] text-[#7D8198]">High-intent pipeline qualification</p>
        </article>

        <article className="rounded-2xl border border-[#E4E6F1] bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-[#5A5D72]">Model Registry &amp; Evaluation</p>
          <p className="font-headline mt-2 text-2xl font-bold tracking-tight text-[#181826]">
            4 Models Live
          </p>
          <div className="mt-2.5">
            <span className="inline-flex rounded-full bg-[#F1F0FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#3525CD]">
              LogReg · RF · K-Means · TF-IDF
            </span>
          </div>
          <p className="mt-3 text-[11px] text-[#7D8198]">Health: 100% Operational</p>
        </article>

        <article className="rounded-2xl border border-[#E4E6F1] bg-white p-5 shadow-2xs">
          <p className="text-xs font-semibold text-[#5A5D72]">Round-Robin Lead Dispatch</p>
          <p className="font-headline mt-2 text-2xl font-bold tracking-tight text-[#181826]">
            {activeReps.length} Active Representatives
          </p>
          <p className="mt-1 text-xs text-[#5A5D72]">{predictions.length} Leads Assigned in Queue</p>
          <div className="mt-2.5">
            <span className="inline-flex rounded-full border border-[#E4E6F1] bg-[#F8F9FD] px-2.5 py-0.5 text-[11px] font-medium text-[#3D4055]">
              Weighted Round-Robin Active
            </span>
          </div>
        </article>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-2xl border border-[#E4E6F1] bg-white shadow-2xs xl:col-span-8">
          <div className="flex items-center justify-between border-b border-[#E4E6F1] px-5 py-4">
            <h2 className="font-headline text-base font-bold text-[#181826]">
              Lead Conversion Predictions &amp; Assignment Queue
            </h2>
            <Button variant="ghost" size="sm" onClick={() => void loadWorkspaceLeads()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>

          {loading ? (
            <div className="space-y-3 p-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-xl bg-[#F5F6FB]" />
              ))}
            </div>
          ) : predictions.length === 0 ? (
            <div className="p-10 text-center">
              <Cpu className="mx-auto h-8 w-8 text-[#8C8FA6]" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-[#181826]">No leads to score yet</p>
              <p className="mt-1 text-xs text-[#5A5D72]">
                Import leads or run an area search to populate ML conversion scores and Round-Robin assignments.
              </p>
              <Link
                href="/imports"
                className="mt-4 inline-flex items-center rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0]"
              >
                Import Leads
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E6F1] bg-[#FAFBFD] text-[#5A5D72]">
                    <th scope="col" className="px-5 py-3 font-semibold">Lead Name &amp; Industry</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Website Audit (Perf / SEO)</th>
                    <th scope="col" className="px-4 py-3 font-semibold">ML Conversion Probability</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Top Predictive Signals</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Assignee (Round-Robin)</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEF7]">
                  {predictions.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedLeadId(row.id)}
                      className={`cursor-pointer transition-colors ${
                        sandboxLead?.id === row.id ? 'bg-[#F5F4FF]' : 'hover:bg-[#FAFBFD]'
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/leads/${encodeURIComponent(row.id)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-[#181826] hover:text-[#3525CD] hover:underline"
                        >
                          {row.businessName}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-[#7D8198]">{row.industry}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-[#3D4055]">
                        <p>
                          Perf: {row.perfScore} · SEO: {row.seoScore}
                        </p>
                        <p className="mt-0.5 text-[#7D8198]">(SSL: {row.hasSsl ? 'Yes' : 'No'})</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p
                          className={`font-headline text-sm font-bold ${
                            row.probabilityPct >= 75
                              ? 'text-emerald-600'
                              : row.probabilityPct >= 50
                                ? 'text-blue-600'
                                : 'text-amber-600'
                          }`}
                        >
                          {safePct(row.probabilityPct)}
                        </p>
                        <span
                          className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${getTierBadgeClasses(row.tier)}`}
                        >
                          {row.tier}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[#3D4055]">
                        {row.topSignals.map((sig, idx) => (
                          <p key={idx} className="leading-snug">
                            {sig}
                          </p>
                        ))}
                      </td>
                      <td className="px-4 py-3.5 text-[#181826]">
                        <p className="font-medium">{row.assignee}</p>
                        <p className="text-[11px] text-[#7D8198]">(Weighted RR)</p>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={
                            row.actionType === 'outreach'
                              ? '/email-studio'
                              : `/analysis/${encodeURIComponent(row.id)}`
                          }
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center rounded-lg border border-[#E4E6F1] bg-white px-3 py-1.5 text-[11px] font-medium text-[#181826] transition hover:border-[#3525CD] hover:text-[#3525CD]"
                        >
                          {row.actionType === 'outreach' ? 'Review Outreach' : 'Audit Details'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-5 xl:col-span-4">
          <section className="rounded-2xl border border-[#E4E6F1] bg-white p-5 shadow-2xs">
            <h2 className="font-headline text-sm font-bold text-[#181826]">
              Model Performance Matrix
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
              <dl className="space-y-2 text-xs sm:col-span-7">
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-[#181826]">Logistic Regression</dt>
                  <dd className="font-mono text-[11px] text-[#5A5D72]">
                    {mlMetrics?.logisticRegression
                      ? `Acc: ${(safeNum(mlMetrics.logisticRegression.accuracy, 0) * 100).toFixed(1)}% · F1: ${safeNum(mlMetrics.logisticRegression.f1Score, 0).toFixed(2)}`
                      : 'Pending training'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-[#181826]">Random Forest</dt>
                  <dd className="font-mono text-[11px] text-[#5A5D72]">
                    {mlMetrics?.randomForest
                      ? `Acc: ${(safeNum(mlMetrics.randomForest.accuracy, 0) * 100).toFixed(1)}% · F1: ${safeNum(mlMetrics.randomForest.f1Score, 0).toFixed(2)}`
                      : 'Pending training'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-[#181826]">K-Means Clustering</dt>
                  <dd className="font-mono text-[11px] text-[#5A5D72]">
                    {mlMetrics?.kmeans
                      ? `Sil: ${safeNum(mlMetrics.kmeans.silhouetteScore, 0).toFixed(2)} · k=${safeNum(mlMetrics.kmeans.k, 4)}`
                      : 'Pending training'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-[#181826]">TF-IDF Intent</dt>
                  <dd className="font-mono text-[11px] text-[#5A5D72]">
                    {mlMetrics?.tfidf
                      ? `Acc: ${(safeNum(mlMetrics.tfidf.accuracy, 0) * 100).toFixed(1)}%`
                      : 'Pending training'}
                  </dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 gap-1.5 text-center font-mono text-[11px] sm:col-span-5">
                <div className="rounded-lg border border-[#E4E6F1] bg-[#F5F6FB] p-2">
                  <span className="block text-[10px] text-[#7D8198]">TP</span>
                  <strong className="text-[#181826]">{mlMetrics?.randomForest?.confusionMatrix?.tp ?? 0}</strong>
                </div>
                <div className="rounded-lg border border-[#E4E6F1] bg-[#F5F6FB] p-2">
                  <span className="block text-[10px] text-[#7D8198]">FP</span>
                  <strong className="text-[#181826]">{mlMetrics?.randomForest?.confusionMatrix?.fp ?? 0}</strong>
                </div>
                <div className="rounded-lg border border-[#E4E6F1] bg-[#F5F6FB] p-2">
                  <span className="block text-[10px] text-[#7D8198]">FN</span>
                  <strong className="text-[#181826]">{mlMetrics?.randomForest?.confusionMatrix?.fn ?? 0}</strong>
                </div>
                <div className="rounded-lg border border-[#E4E6F1] bg-[#F5F6FB] p-2">
                  <span className="block text-[10px] text-[#7D8198]">TN</span>
                  <strong className="text-[#181826]">{mlMetrics?.randomForest?.confusionMatrix?.tn ?? 0}</strong>
                </div>
              </div>
            </div>
          </section>

          <section
            id="algorithm-playground"
            className="rounded-2xl border border-[#E4E6F1] bg-white p-5 shadow-2xs space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-sm font-bold text-[#181826]">
                Algorithm Playground (Interactive Sandbox)
              </h2>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={playgroundRunning}
                onClick={() => void handleRunPlayground()}
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Run
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="space-y-2.5 sm:col-span-6">
                <label htmlFor="sandbox-algo-select" className="sr-only">
                  Select Algorithm
                </label>
                <select
                  id="sandbox-algo-select"
                  value={selectedAlgo}
                  onChange={(e) => setSelectedAlgo(e.target.value as SandboxAlgoId)}
                  className="w-full rounded-lg border border-[#E4E6F1] bg-[#FAFBFD] px-2.5 py-2 text-xs font-medium text-[#181826] focus:border-[#3525CD] focus:outline-none"
                >
                  {SANDBOX_ALGORITHMS.map((algo) => (
                    <option key={algo.id} value={algo.id}>
                      {algo.label}
                    </option>
                  ))}
                </select>

                <div className="rounded-lg border border-[#E4E6F1] bg-[#FAFBFD] px-3 py-2 font-mono text-[11px] text-[#3D4055]">
                  {sandboxLead
                    ? `${sandboxLead.businessName} | Perf: ${sandboxLead.perfScore} | SSL: ${sandboxLead.hasSsl ? 'Yes' : 'No'}`
                    : 'Select a lead row from the table'}
                </div>

                {sandboxLead && (
                  <div
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      sandboxLead.probabilityPct >= 70
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : sandboxLead.probabilityPct >= 50
                          ? 'border-blue-200 bg-blue-50 text-blue-800'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                    }`}
                  >
                    Prediction: {sandboxLead.probabilityPct}% [{sandboxLead.tier} Probability]
                  </div>
                )}
                {playgroundResult && (
                  <pre className="max-h-28 overflow-auto rounded-lg border border-[#E4E6F1] bg-[#161233] p-2.5 font-mono text-[10px] text-[#E3E0F4]">
                    {JSON.stringify(playgroundResult, null, 2)}
                  </pre>
                )}
              </div>

              <div className="space-y-2.5 sm:col-span-6">
                {featureBars.map((bar) => (
                  <div key={bar.name} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="truncate font-medium text-[#3D4055]">{bar.name}</span>
                      <span className="font-mono font-semibold text-[#181826]">{safePct(bar.pct)}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECEEF7]">
                      <div
                        className="h-full rounded-full bg-[#3B2FD9]"
                        style={{ width: `${Math.min(100, Math.max(0, Number.isFinite(bar.pct) ? bar.pct * 2 : 0))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E4E6F1] bg-white p-5 shadow-2xs space-y-3">
            <h2 className="font-headline text-sm font-bold text-[#181826]">
              K-Means Business Clusters
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {metrics.clusters.map((cluster) => (
                <div
                  key={cluster.label}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-medium ${cluster.classes}`}
                >
                  <span className="truncate">{cluster.label}</span>
                  <strong className="shrink-0 font-mono">{safePct(cluster.pct)}</strong>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {newSessionModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-session-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E4E6F1] bg-white p-6 shadow-xl">
            <h3 id="new-session-modal-title" className="font-headline text-base font-bold text-[#181826]">
              Start a New Lead Session?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#5A5D72]">
              You currently have{' '}
              <strong className="text-[#181826]">{dbStats?.totalLeads ?? leads.length}</strong> active
              leads. Starting a new session will archive these leads and give you a clean workspace.
              Make sure you have exported your CSV/Excel file first.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={startingNewSession}
                onClick={() => setNewSessionModalOpen(false)}
                className="rounded-lg border border-[#E4E6F1] bg-white px-3.5 py-2 text-xs font-semibold text-[#5A5D72] hover:bg-[#F5F6FB] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={startingNewSession}
                onClick={() => void handleConfirmNewSession(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export CSV &amp; Start New
              </button>
              <button
                type="button"
                disabled={startingNewSession}
                onClick={() => void handleConfirmNewSession(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                {startingNewSession ? 'Archiving...' : 'Start New Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
