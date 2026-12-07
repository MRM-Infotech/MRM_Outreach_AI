'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { saveAuthSession } from '@/lib/auth-api';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        credentials: 'include', // HttpOnly cookie session — never localStorage
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.message ?? payload.error ?? 'Invalid email or password.');
      }

      if (payload?.user && payload?.organization) {
        saveAuthSession({ user: payload.user, organization: payload.organization });
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Brand Header */}
      <div className="text-center">
        <Link
          href="/"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C6F432] text-[#0B0B0C] shadow-[0_0_32px_-4px_rgba(198,244,50,0.65)] transition hover:opacity-90"
          aria-label="MRM Outreach AI Home"
        >
          <Sparkles className="h-6 w-6" />
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white">
          Sign in to MRM Outreach AI
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Traceable lead intelligence, 4-state email checks, and bounded AI workflows.
        </p>
      </div>

      {/* Auth Card */}
      <div className="glass-card rounded-2xl p-6 sm:p-7">
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Work Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#C6F432]/60 focus:bg-white/[0.06]"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-medium text-zinc-300">
                Password
              </label>
              <Link href="/forgot-password" className="text-xs text-[#C6F432] hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-[#C6F432]/60 focus:bg-white/[0.06]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-lime mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C6F432]" />
            HttpOnly RLS Session
          </span>
          <Link href="/register" className="font-medium text-white hover:text-[#C6F432]">
            Create workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
