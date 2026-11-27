'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboardOverview, DashboardOverview } from '@/lib/dashboard-api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Users,
  CheckCircle2,
  Send,
  MailCheck,
  TrendingUp,
  FileSpreadsheet,
  PlusCircle,
  Clock,
  ArrowRight,
  Activity,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';

const STAGE_COLORS: Record<string, string> = {
  New: '#60a5fa',
  Qualified: '#a78bfa',
  Contacted: '#f59e0b',
  Replied: '#10b981',
  Converted: '#22c55e',
};

export default function DashboardOverviewPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        setIsLoading(true);
        const res = await getDashboardOverview();
        setData(res);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const kpis = data?.kpis || {
    totalLeads: 0,
    newLeads: 0,
    qualifiedLeads: 0,
    contactedLeads: 0,
    repliedLeads: 0,
    convertedLeads: 0,
    totalCampaigns: 0,
    emailsSent: 0,
    emailsOpened: 0,
    openRate: 0,
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-100">Overview</h1>
          <p className="text-sm text-neutral-400">
            Real-time performance snapshot of leads, campaigns, and delivery metrics.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/leads">
            <Button variant="outline" size="sm" className="border-neutral-800 bg-neutral-900 text-neutral-200 hover:bg-neutral-800">
              <FileSpreadsheet className="mr-2 h-4 w-4 text-blue-400" />
              Import CSV
            </Button>
          </Link>
          <Link href="/campaigns">
            <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white">
              <PlusCircle className="mr-2 h-4 w-4" />
              New Campaign
            </Button>
          </Link>
        </div>
      </div>

      {/* 6 KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="border-neutral-800 bg-neutral-900/80 p-4">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Total Leads</span>
            <Users className="h-4 w-4 text-neutral-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-neutral-100">{kpis.totalLeads}</div>
          <div className="text-[11px] text-neutral-500 mt-1">Across all pipelines</div>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/80 p-4">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Qualified</span>
            <CheckCircle2 className="h-4 w-4 text-purple-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-neutral-100">{kpis.qualifiedLeads}</div>
          <div className="text-[11px] text-neutral-500 mt-1">Ready for outreach</div>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/80 p-4">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Contacted</span>
            <Send className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-neutral-100">{kpis.contactedLeads}</div>
          <div className="text-[11px] text-neutral-500 mt-1">Pitch delivered</div>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/80 p-4">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Emails Sent</span>
            <MailCheck className="h-4 w-4 text-blue-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-neutral-100">{kpis.emailsSent}</div>
          <div className="text-[11px] text-neutral-500 mt-1">From active campaigns</div>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/80 p-4">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Open Rate</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-neutral-100">{kpis.openRate}%</div>
          <div className="text-[11px] text-neutral-500 mt-1">{kpis.emailsOpened} emails opened</div>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/80 p-4">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Converted</span>
            <Activity className="h-4 w-4 text-green-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-neutral-100">{kpis.convertedLeads}</div>
          <div className="text-[11px] text-neutral-500 mt-1">Won opportunities</div>
        </Card>
      </div>

      {/* Main Section: Pipeline Chart & Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Pipeline Breakdown Bar Chart */}
        <Card className="lg:col-span-2 border-neutral-800 bg-neutral-900/80">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-semibold text-neutral-100 flex items-center gap-2">
                <Layers className="h-4 w-4 text-blue-400" />
                Pipeline Stage Distribution
              </CardTitle>
              <CardDescription className="text-xs text-neutral-400">
                Number of prospects in each sales conversion phase
              </CardDescription>
            </div>
            <Link href="/pipeline">
              <Button variant="ghost" size="sm" className="text-xs text-neutral-400 hover:text-white">
                View Kanban <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-[280px] w-full">
              {isLoading ? (
                <div className="flex h-full items-center justify-center text-sm text-neutral-500">
                  Loading metrics...
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data?.pipelineChart || []}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <XAxis
                      dataKey="stage"
                      stroke="#737373"
                      fontSize={12}
                      tickLine={false}
                      axisLine={{ stroke: '#262626' }}
                    />
                    <YAxis
                      stroke="#737373"
                      fontSize={12}
                      tickLine={false}
                      axisLine={{ stroke: '#262626' }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#171717',
                        borderColor: '#262626',
                        borderRadius: '8px',
                        color: '#f5f5f5',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#60a5fa' }}
                    />
                    <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                      {(data?.pipelineChart || []).map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={STAGE_COLORS[entry.stage] || '#60a5fa'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Right 1 Col: Recent Activity Timeline */}
        <Card className="border-neutral-800 bg-neutral-900/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-neutral-100 flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-400" />
              Recent Activities
            </CardTitle>
            <CardDescription className="text-xs text-neutral-400">
              Live audit events & stage progressions
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {isLoading ? (
              <div className="py-12 text-center text-sm text-neutral-500">Loading activity feed...</div>
            ) : !data?.recentActivities?.length ? (
              <div className="py-12 text-center">
                <Clock className="mx-auto h-8 w-8 text-neutral-600 mb-2" />
                <p className="text-sm text-neutral-400">No activity logged yet</p>
                <p className="text-xs text-neutral-500 mt-0.5">Move leads in Pipeline to see live logs</p>
              </div>
            ) : (
              <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
                {data.recentActivities.map((act) => (
                  <div key={act.id} className="flex items-start gap-3 text-xs border-b border-neutral-800/60 pb-2.5 last:border-0">
                    <div className="mt-0.5 h-2 w-2 rounded-full bg-blue-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-neutral-200 truncate">{act.title}</p>
                      {act.lead && (
                        <p className="text-[11px] text-neutral-400 truncate">
                          Lead: <span className="text-neutral-300">{act.lead.businessName}</span>
                        </p>
                      )}
                      {act.description && (
                        <p className="text-[11px] text-neutral-500 truncate mt-0.5">{act.description}</p>
                      )}
                    </div>
                    <span className="text-[10px] text-neutral-500 shrink-0 whitespace-nowrap">
                      {new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
