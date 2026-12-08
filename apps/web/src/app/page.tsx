'use client';

import Link from 'next/link';
import { ArrowRight, Cpu, Download, Layers, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

export default function HomePage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#F5F6FB] text-[#181826] flex flex-col">
      <header className="border-b border-[#E4E6F1] bg-white px-6 py-4">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#635BFF] to-[#3B2FD9] text-white shadow-sm">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="font-headline text-lg font-bold tracking-tight text-[#181826]">
              MRM Outreach AI
            </span>
          </Link>

          <nav className="flex items-center gap-5 text-sm font-medium text-[#5A5D72]">
            <Link href="/features" className="hover:text-[#181826] transition">
              Features
            </Link>
            <Link href="/pricing" className="hover:text-[#181826] transition">
              Pricing
            </Link>
            <Link href="/contact" className="hover:text-[#181826] transition">
              Contact
            </Link>
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="rounded-lg bg-[#3B2FD9] px-4 py-2 text-white shadow-xs hover:bg-[#2F24B8] transition"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-lg bg-[#3B2FD9] px-4 py-2 text-white shadow-xs hover:bg-[#2F24B8] transition"
              >
                Sign In
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 py-20 text-center">
        <span className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-[#D8D4FA] bg-[#F1F0FF] px-3.5 py-1 text-xs font-semibold text-[#3525CD]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          AI-Powered B2B Lead Discovery &amp; ML Scoring
        </span>

        <h1 className="font-headline text-4xl font-extrabold tracking-tight text-[#181826] sm:text-5xl">
          Discover Local B2B Leads, Audit Websites &amp; Export in One Click
        </h1>

        <p className="mt-5 max-w-2xl text-base text-[#5A5D72]">
          Enter a prompt, niche, and location to find real businesses, run automated HTTP website
          audits and ML conversion scoring, and export clean Excel (.xlsx) or CSV sheets.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B2FD9] px-7 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#2F24B8] transition"
            >
              Go to Dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B2FD9] px-7 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#2F24B8] transition"
            >
              Sign In to Workspace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <Link
            href="/features"
            className="inline-flex items-center gap-2 rounded-xl border border-[#E4E6F1] bg-white px-7 py-3.5 text-sm font-semibold text-[#181826] hover:bg-[#FAFBFD] transition"
          >
            Explore Features
          </Link>
        </div>

        <section className="mt-20 grid w-full gap-6 text-left md:grid-cols-3">
          <div className="rounded-2xl border border-[#E4E6F1] bg-white p-6 shadow-2xs">
            <Sparkles className="h-5 w-5 text-[#3525CD]" aria-hidden="true" />
            <h3 className="font-headline mt-3 text-base font-bold text-[#181826]">
              Prompt &amp; Location Search
            </h3>
            <p className="mt-1.5 text-sm text-[#5A5D72]">
              Discover businesses by niche, city, and custom prompt with automatic deduplication.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E6F1] bg-white p-6 shadow-2xs">
            <Cpu className="h-5 w-5 text-[#3525CD]" aria-hidden="true" />
            <h3 className="font-headline mt-3 text-base font-bold text-[#181826]">
              Real Audit &amp; ML Engine
            </h3>
            <p className="mt-1.5 text-sm text-[#5A5D72]">
              Measure SSL, mobile viewport, SEO tags, and rank leads with Logistic Regression &amp; Random Forest.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E4E6F1] bg-white p-6 shadow-2xs">
            <Download className="h-5 w-5 text-[#3525CD]" aria-hidden="true" />
            <h3 className="font-headline mt-3 text-base font-bold text-[#181826]">
              One-Click Excel &amp; CSV Export
            </h3>
            <p className="mt-1.5 text-sm text-[#5A5D72]">
              Download sanitized `.xlsx` workbooks and UTF-8 `.csv` files directly from the dashboard.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
