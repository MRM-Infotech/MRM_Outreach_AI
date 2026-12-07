'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Loader2,
  Plus,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);

interface SuppressionItem {
  id: string;
  normalizedEmail?: string;
  email?: string;
  reason: string;
  createdAt?: string;
}

export default function SettingsWorkspace() {
  const [suppressions, setSuppressions] = useState<SuppressionItem[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/suppressions`, { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data?.suppressions ?? data?.data ?? []);
        if (!cancelled) setSuppressions(list);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddSuppression = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newEmail.trim().toLowerCase();
    if (!cleaned || submitting) return;

    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE}/suppressions`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleaned, reason: 'MANUAL_DO_NOT_CONTACT' }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error(payload.error ?? payload.message ?? 'Could not add suppression entry.');
      }
      const saved = await res.json();
      const record: SuppressionItem = saved?.entry ?? saved?.suppression ?? {
        id: `${Date.now()}`,
        normalizedEmail: cleaned,
        reason: 'MANUAL_DO_NOT_CONTACT',
      };
      setSuppressions((prev) => [record, ...prev]);
      setNewEmail('');
      setMessage(`Added ${cleaned} to workspace suppression list.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <div className="space-y-1">
        <p className="font-mono text-xs tracking-widest text-[#C6F432] uppercase">
          Workspace Governance
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Deliverability &amp; Suppression Settings
        </h1>
        <p className="text-sm text-zinc-400">
          Manage persistent opt-out protection, Amazon SES warm-up limits, and bounded LLM
          configuration.
        </p>
      </div>

      {/* Policy Overview Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <GlassCard padding="lg" className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <ShieldCheck className="h-4 w-4 text-[#C6F432]" />
            <h2>Deliverability Guardrails (v1.1)</h2>
          </div>
          <ul className="space-y-2 text-xs text-zinc-300">
            <li>• Dedicated sending subdomain with SPF, Easy DKIM, and DMARC enforcement.</li>
            <li>• Hard bounces and complaints auto-suppress via verified Amazon SNS webhooks.</li>
            <li>• Minimum 50-email sample required before campaign auto-pause triggers.</li>
            <li>• Suppression entries persist even if a lead row is deleted.</li>
          </ul>
        </GlassCard>

        <GlassCard padding="lg" className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Server className="h-4 w-4 text-[#C6F432]" />
            <h2>Runtime Isolation &amp; AI Policy</h2>
          </div>
          <ul className="space-y-2 text-xs text-zinc-300">
            <li>• PostgreSQL Row-Level Security (RLS) scoped per authenticated workspace.</li>
            <li>• Private Python worker isolated from public traffic via shared HMAC secret.</li>
            <li>• Configurable LLM adapter (`gemini-2.5-flash`) restricted to 6 allowlisted tools.</li>
            <li>• Direct email dispatch from natural-language prompts permanently blocked.</li>
          </ul>
        </GlassCard>
      </div>

      {/* Suppression List Manager */}
      <GlassCard padding="lg" className="space-y-4">
        <div className="flex items-center gap-2">
          <Ban className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-white">
            Persistent Suppression List ({suppressions.length})
          </h2>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
          >
            <AlertTriangle className="h-4 w-4 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>{message}</span>
          </div>
        )}

        <form onSubmit={handleAddSuppression} className="flex flex-col gap-2.5 sm:flex-row">
          <label htmlFor="suppress-email" className="sr-only">
            Email address to suppress
          </label>
          <input
            id="suppress-email"
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="Add email to Do-Not-Contact list (e.g. optout@domain.com)"
            className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#C6F432]/60"
          />
          <button
            type="submit"
            disabled={submitting}
            className="btn-lime inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Add Suppression
          </button>
        </form>

        <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-white/[0.02]">
          {loading ? (
            <div className="p-6 text-center text-xs text-zinc-400">Loading suppression list...</div>
          ) : suppressions.length === 0 ? (
            <div className="p-6 text-center text-xs text-zinc-400">
              No suppressed addresses yet. Unsubscribes and SES bounces appear here automatically.
            </div>
          ) : (
            suppressions.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <span className="font-mono text-zinc-200">
                  {item.normalizedEmail ?? item.email}
                </span>
                <span className="rounded-full bg-red-500/15 px-2.5 py-0.5 font-mono text-[11px] text-red-300">
                  {item.reason}
                </span>
              </div>
            ))
          )}
        </div>
      </GlassCard>
    </div>
  );
}
