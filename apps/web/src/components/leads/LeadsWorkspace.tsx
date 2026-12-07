'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  GlobeLock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import EmailStatusBadge, {
  EmailValidationStatusValue,
} from '@/components/leads/EmailStatusBadge';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);

interface FieldProvenance {
  source?: string;
  confidence?: number;
  fetchedAt?: string;
}

interface WebsiteAuditSummary {
  id: string;
  cleanedContentSummary?: string | null;
  hasHttps?: boolean | null;
  hasMobileViewport?: boolean | null;
  findings?: Array<{ claim?: string; evidenceSnippet?: string; severity?: string }>;
}

interface LeadRecord {
  id: string;
  businessName?: string | null;
  category?: string | null;
  businessCategory?: string | null;
  email?: string | null;
  businessEmail?: string | null;
  emailStatus?: EmailValidationStatusValue;
  emailReasonCode?: string | null;
  emailSuggestion?: string | null;
  phone?: string | null;
  businessPhone?: string | null;
  address?: string | null;
  location?: string | null;
  city?: string | null;
  country?: string | null;
  websiteUrl?: string | null;
  website?: string | null;
  status?: string | null;
  fieldSources?: Record<string, FieldProvenance> | null;
  websiteAudits?: WebsiteAuditSummary[];
}

type FilterTab = 'ALL' | 'VALID' | 'RISKY' | 'INVALID' | 'UNKNOWN' | 'NO_WEBSITE';

function safeExternalHref(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export default function LeadsWorkspace() {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [selectedLead, setSelectedLead] = useState<LeadRecord | null>(null);

  const loadLeads = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/leads?limit=100`, { credentials: 'include' });
      if (!res.ok) throw new Error('Could not load leads from your workspace.');
      const data = await res.json();
      const list: LeadRecord[] = Array.isArray(data)
        ? data
        : (data?.leads ?? data?.data ?? []);
      setLeads(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch leads.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLeads();
  }, []);

  const getEmail = (l: LeadRecord) => l.email ?? l.businessEmail ?? null;
  const getPhone = (l: LeadRecord) => l.phone ?? l.businessPhone ?? null;
  const getWebsite = (l: LeadRecord) => l.websiteUrl ?? l.website ?? null;
  const getCategory = (l: LeadRecord) => l.category ?? l.businessCategory ?? null;

  const counts = useMemo(() => {
    return {
      ALL: leads.length,
      VALID: leads.filter((l) => l.emailStatus === 'VALID').length,
      RISKY: leads.filter((l) => l.emailStatus === 'RISKY').length,
      INVALID: leads.filter((l) => l.emailStatus === 'INVALID').length,
      UNKNOWN: leads.filter((l) => l.emailStatus === 'UNKNOWN').length,
      NO_WEBSITE: leads.filter((l) => !getWebsite(l)).length,
    };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((lead) => {
      const site = getWebsite(lead);
      if (activeTab === 'NO_WEBSITE' && site) return false;
      if (
        activeTab !== 'ALL' &&
        activeTab !== 'NO_WEBSITE' &&
        lead.emailStatus !== activeTab
      ) {
        return false;
      }

      if (!q) return true;
      return [
        lead.businessName,
        getCategory(lead),
        getEmail(lead),
        lead.city,
        getPhone(lead),
        lead.address ?? lead.location,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [leads, activeTab, query]);

  const tabs: Array<{ key: FilterTab; label: string }> = [
    { key: 'ALL', label: `All (${counts.ALL})` },
    { key: 'VALID', label: `Valid (${counts.VALID})` },
    { key: 'RISKY', label: `Risky (${counts.RISKY})` },
    { key: 'INVALID', label: `Invalid (${counts.INVALID})` },
    { key: 'UNKNOWN', label: `Unknown (${counts.UNKNOWN})` },
    { key: 'NO_WEBSITE', label: `No Website (${counts.NO_WEBSITE})` },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-xs tracking-widest text-[#C6F432] uppercase">
            Lead Directory
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Leads &amp; 4-State Email Analysis
          </h1>
          <p className="text-sm text-zinc-400">
            Inspect field-level provenance, website audits, and campaign eligibility. Invalid
            addresses are permanently blocked from sending.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadLeads}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/templates"
            className="btn-lime inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Filtered XLSX
          </Link>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <GlassCard padding="sm" className="space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-[#C6F432] text-[#0B0B0C]'
                      : 'border border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search business, email, city..."
              aria-label="Search leads"
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2 pr-3 pl-9 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#C6F432]/60"
            />
          </div>
        </div>
      </GlassCard>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Leads Table */}
      <GlassCard padding="none" className="overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-[#C6F432]" />
            <span>Loading workspace leads...</span>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="py-16 text-center text-sm text-zinc-400">
            No leads match the current filter. Try switching tabs or running the AI Lead Agent.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs">
              <thead className="bg-white/[0.03] text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">
                <tr>
                  <th className="px-4 py-3.5">Business</th>
                  <th className="px-4 py-3.5">Contact &amp; Email</th>
                  <th className="px-4 py-3.5">Email Analysis</th>
                  <th className="px-4 py-3.5">Website</th>
                  <th className="px-4 py-3.5">Location</th>
                  <th className="px-4 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.07]">
                {filteredLeads.map((lead) => {
                  const email = getEmail(lead);
                  const phone = getPhone(lead);
                  const website = getWebsite(lead);
                  const category = getCategory(lead);
                  const safeSite = safeExternalHref(website);

                  return (
                    <tr
                      key={lead.id}
                      onClick={() => setSelectedLead(lead)}
                      className="cursor-pointer transition hover:bg-white/[0.04]"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-white">
                          {lead.businessName || '(Unnamed Business)'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-400">
                          {category || 'Uncategorized'} · {lead.status || 'NEW'}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-mono text-zinc-200">{email || '—'}</p>
                        {phone && <p className="mt-0.5 text-[11px] text-zinc-400">{phone}</p>}
                      </td>

                      <td className="px-4 py-3.5">
                        <EmailStatusBadge
                          status={lead.emailStatus}
                          reasonCode={lead.emailReasonCode}
                          suggestion={lead.emailSuggestion}
                          hasEmail={Boolean(email)}
                        />
                      </td>

                      <td className="px-4 py-3.5">
                        {safeSite ? (
                          <a
                            href={safeSite}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-zinc-200 hover:text-[#C6F432]"
                          >
                            <Globe className="h-3.5 w-3.5" />
                            <span>Visit</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#C6F432]/12 px-2.5 py-0.5 text-[11px] font-medium text-[#C6F432]">
                            <GlobeLock className="h-3 w-3" />
                            No Website
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-zinc-300">
                        {lead.city || lead.location || '—'}
                        {lead.country ? `, ${lead.country}` : ''}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLead(lead);
                          }}
                          className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white hover:border-[#C6F432]/40"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* Slide-Over Lead Provenance & Website Audit Drawer */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setSelectedLead(null)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-white/10 bg-[#121316] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="font-mono text-[11px] tracking-wider text-[#C6F432] uppercase">
                  Lead Record &amp; Provenance
                </p>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  {selectedLead.businessName || 'Unnamed Lead'}
                </h2>
                <p className="text-xs text-zinc-400">
                  {getCategory(selectedLead) || 'Business'} · Status: {selectedLead.status || 'NEW'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close lead details"
                onClick={() => setSelectedLead(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-sm">
              {/* Contact Summary */}
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs">
                <div className="flex items-center gap-2 text-zinc-300">
                  <Mail className="h-4 w-4 text-zinc-500" />
                  <span className="font-mono">{getEmail(selectedLead) || 'No email collected'}</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300">
                  <Phone className="h-4 w-4 text-zinc-500" />
                  <span>{getPhone(selectedLead) || 'No phone'}</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300">
                  <MapPin className="h-4 w-4 text-zinc-500" />
                  <span>
                    {[selectedLead.address ?? selectedLead.location, selectedLead.city, selectedLead.country]
                      .filter(Boolean)
                      .join(', ') || 'No address'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-zinc-300">
                  <Building2 className="h-4 w-4 text-zinc-500" />
                  <span>{getWebsite(selectedLead) || 'No website detected'}</span>
                </div>
              </div>

              {/* Email Validation Status */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                  Email Validation Gate
                </h3>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <EmailStatusBadge
                    status={selectedLead.emailStatus}
                    reasonCode={selectedLead.emailReasonCode}
                    suggestion={selectedLead.emailSuggestion}
                    hasEmail={Boolean(getEmail(selectedLead))}
                  />
                </div>
              </div>

              {/* Field Provenance */}
              {selectedLead.fieldSources && Object.keys(selectedLead.fieldSources).length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                    Field Provenance (Traceable Sources)
                  </h3>
                  <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[0.03] text-xs">
                    {Object.entries(selectedLead.fieldSources).map(([field, meta]) => (
                      <div key={field} className="flex items-center justify-between px-3.5 py-2.5">
                        <span className="font-mono text-zinc-200">{field}</span>
                        <span className="text-zinc-400">
                          {meta?.source ?? 'unknown'}
                          {typeof meta?.confidence === 'number'
                            ? ` · ${Math.round(meta.confidence * 100)}%`
                            : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Cleaned Website Audit Summary */}
              {selectedLead.websiteAudits && selectedLead.websiteAudits.length > 0 && (
                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#C6F432]" />
                    Website Audit Summary (No Raw HTML Stored)
                  </h3>
                  {selectedLead.websiteAudits.slice(0, 1).map((audit) => (
                    <div
                      key={audit.id}
                      className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs"
                    >
                      <p className="leading-relaxed text-zinc-300">
                        {audit.cleanedContentSummary || 'Audit completed.'}
                      </p>
                      {audit.findings && audit.findings.length > 0 && (
                        <ul className="space-y-2 border-t border-white/10 pt-3">
                          {audit.findings.map((f, idx) => (
                            <li key={idx} className="rounded-lg bg-white/[0.03] p-2.5">
                              <p className="font-medium text-white">{f.claim}</p>
                              {f.evidenceSnippet && (
                                <p className="mt-1 font-mono text-[11px] text-zinc-400">
                                  Evidence: {f.evidenceSnippet}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
