'use client';

import React, { useEffect, useState } from 'react';
import {
  fetchAnalyticsData,
  AnalyticsData,
} from '@/lib/analytics-api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Users,
  Send,
  Eye,
  MessageSquare,
  Sparkles,
  RefreshCw,
  TrendingUp,
  Cpu,
  MailCheck,
  CheckCircle2,
  DollarSign,
  AlertCircle,
  Clock,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from 'recharts';

export function AnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchAnalyticsData();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading && !data) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Compiling deep outreach telemetry & AI costs...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-destructive" />
        <h3 className="mt-2 text-base font-semibold text-destructive">Failed to load analytics</h3>
        <p className="text-sm text-muted-foreground">{error}</p>
        <Button onClick={loadData} variant="outline" className="mt-4 gap-2">
          <RefreshCw className="h-4 w-4" /> Try Again
        </Button>
      </div>
    );
  }

  const s = data?.summary;
  const ai = data?.aiUsage;
  const ses = data?.sesStatus;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Analytics & Intelligence Hub</h1>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-medium">
              v1.0.0 Live
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Real-time pipeline conversion rates, outbound email health, and Google Gemini token economics.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={loadData}
            variant="outline"
            size="sm"
            disabled={loading}
            className="gap-2 border-border/80"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Metrics
          </Button>
        </div>
      </div>

      {/* Cloud Dispatch & SES Infrastructure Status Banner */}
      <div className="rounded-xl border border-blue-500/20 bg-gradient-to-r from-blue-500/5 via-indigo-500/5 to-slate-900/40 p-4 backdrop-blur-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-500/10 p-2 text-blue-500">
              <MailCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">Amazon SES Production Dispatcher</span>
                {ses?.configured ? (
                  <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-xs">
                    AWS Production Active
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30 text-xs">
                    Sandbox / Simulated Safe Mode
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{ses?.message}</p>
            </div>
          </div>
          {ses?.max24HourSend ? (
            <div className="flex items-center gap-4 text-xs">
              <div className="bg-background/80 px-3 py-1.5 rounded-md border text-muted-foreground">
                24h Quota: <strong className="text-foreground">{ses.max24HourSend.toLocaleString()}</strong>
              </div>
              <div className="bg-background/80 px-3 py-1.5 rounded-md border text-muted-foreground">
                Sent 24h: <strong className="text-foreground">{(ses.sentLast24Hours || 0).toLocaleString()}</strong>
              </div>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" /> Ready for cold campaigns
            </div>
          )}
        </div>
      </div>

      {/* Top Level KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/60 bg-gradient-to-b from-card to-card/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Audience
            </CardTitle>
            <Users className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.totalLeads ?? 0}</div>
            <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-emerald-500" />
              <span>{s?.convertedLeads ?? 0} converted / qualified</span>
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-gradient-to-b from-card to-card/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Email Open Rate
            </CardTitle>
            <Eye className="h-4 w-4 text-indigo-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.openRate ?? 0}%</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {s?.emailsOpened ?? 0} opens of {s?.emailsSent ?? 0} dispatched
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-gradient-to-b from-card to-card/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Reply Rate
            </CardTitle>
            <MessageSquare className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{s?.replyRate ?? 0}%</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {s?.repliedLeads ?? 0} responses from prospects
            </p>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-gradient-to-b from-card to-card/50">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              AI Token Cost
            </CardTitle>
            <Sparkles className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${ai?.estimatedCostUsd ?? 0}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {(ai?.totalTokens || 0).toLocaleString()} tokens consumed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section: Conversion Funnel & Delivery Breakdown */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Pipeline Funnel */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Lead Conversion Funnel
            </CardTitle>
            <CardDescription>
              Prospect progression from cold ingestion to opportunity closing
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data?.funnelData || []}
                layout="vertical"
                margin={{ top: 10, right: 30, left: 60, bottom: 10 }}
              >
                <XAxis type="number" stroke="#888888" fontSize={11} />
                <YAxis
                  type="category"
                  dataKey="stage"
                  stroke="#888888"
                  fontSize={11}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: any) => [`${value} Leads`, 'Volume']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {(data?.funnelData || []).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill || '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Email Delivery Breakdown */}
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Send className="h-4 w-4 text-primary" />
              Delivery & Engagement Distribution
            </CardTitle>
            <CardDescription>
              Telemetry status breakdown of outbound cold email sequences
            </CardDescription>
          </CardHeader>
          <CardContent className="flex h-72 items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data?.deliveryBreakdown || []}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {(data?.deliveryBreakdown || []).map((entry, index) => (
                    <Cell key={`cell-pie-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: any, name: any) => [`${value} Events`, name]}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-2 pl-4 text-xs">
              {(data?.deliveryBreakdown || []).map((item) => (
                <div key={item.name} className="flex items-center gap-2">
                  <div
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-muted-foreground">{item.name}:</span>
                  <strong className="text-foreground">{item.value}</strong>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Token Economics & Campaign Performance Table */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* AI Unit Economics Card */}
        <Card className="border-border/60 bg-gradient-to-br from-card via-card to-purple-950/10">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Cpu className="h-4 w-4 text-purple-400" />
              AI Intelligence Economics
            </CardTitle>
            <CardDescription>Google Gemini 2.0 Flash unit costs</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-purple-500/20 bg-purple-500/5 p-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Avg Cost / Analyzed Lead</span>
                <DollarSign className="h-3.5 w-3.5 text-purple-400" />
              </div>
              <div className="text-xl font-bold text-foreground mt-1">
                ${ai?.avgCostPerLeadUsd?.toFixed(4) || '0.0000'}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-border/40">
                <span className="text-muted-foreground">Total Audits Ran</span>
                <span className="font-semibold">{ai?.totalAudits || 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/40">
                <span className="text-muted-foreground">Deep Business Analyses</span>
                <span className="font-semibold">{ai?.totalAnalyses || 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/40">
                <span className="text-muted-foreground">Prompt (Input) Tokens</span>
                <span className="font-mono">{ai?.promptTokens?.toLocaleString() || 0}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/40">
                <span className="text-muted-foreground">Completion (Output) Tokens</span>
                <span className="font-mono">{ai?.completionTokens?.toLocaleString() || 0}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted-foreground">Overall Incurred Cost</span>
                <span className="font-bold text-emerald-500">${ai?.estimatedCostUsd || '0.0000'}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Campaign Performance Table */}
        <Card className="border-border/60 md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Send className="h-4 w-4 text-primary" />
              Campaign Performance Leaderboard
            </CardTitle>
            <CardDescription>
              Conversion efficiency across recent cold outreach campaigns
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(!data?.campaignPerformance || data.campaignPerformance.length === 0) ? (
              <div className="flex h-48 flex-col items-center justify-center text-center text-sm text-muted-foreground">
                <MailCheck className="h-8 w-8 text-muted-foreground/40 mb-2" />
                <p>No active campaigns launched yet.</p>
                <p className="text-xs mt-1">Draft and send campaigns from Email Studio to see live metrics.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground text-left">
                      <th className="pb-2 font-medium">Campaign Name</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 font-medium text-right">Sent</th>
                      <th className="pb-2 font-medium text-right">Open Rate</th>
                      <th className="pb-2 font-medium text-right">Reply Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40">
                    {data.campaignPerformance.map((c) => (
                      <tr key={c.id} className="hover:bg-muted/30">
                        <td className="py-2.5 font-medium text-foreground">{c.name}</td>
                        <td className="py-2.5">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                            {c.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-right font-mono">{c.sent}</td>
                        <td className="py-2.5 text-right font-mono text-blue-400">{c.openRate}%</td>
                        <td className="py-2.5 text-right font-mono text-emerald-400">{c.replyRate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
