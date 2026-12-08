import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Compass,
  FileSpreadsheet,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { PublicLayout } from '@/components/layout/PublicLayout';

export const metadata = {
  title: 'MRM Outreach AI — Evidence-Based Lead Generation & Outreach for Agencies',
  description:
    'Collect local business leads, check email deliverability, audit weak websites with captured evidence, review drafts, and dispatch safely via Amazon SES.',
};

const PILLARS = [
  {
    icon: Compass,
    title: 'Area Discovery & CSV/Excel Imports',
    body: 'Collect local businesses by area and category or upload existing spreadsheets with 20-row validation preview and duplicate detection.',
  },
  {
    icon: MailCheck,
    title: 'Four-State Email Verification',
    body: 'Classify every business address as Valid, Risky, Invalid, or Unknown with clear reason codes and explicit confirmation gates before using risky contacts.',
  },
  {
    icon: ShieldCheck,
    title: 'Evidence-Linked Website Audits',
    body: 'Run deterministic checks plus AI audits where every finding cites a specific evidence ID captured from the inspected site.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Template-Locked XLSX & SES Campaigns',
    body: 'Export formula-safe Excel files matching your exact column order, review AI email drafts side-by-side, and send through Amazon SES with auto-pause guardrails.',
  },
];

export default function PublicWelcomePage() {
  return (
    <PublicLayout>
      <div className="space-y-14">
        <section className="rounded-2xl border border-[#E3E0F4] bg-white p-8 sm:p-12 space-y-6">
          <p className="inline-flex items-center rounded-full bg-[#F2EFFF] px-3 py-1 text-xs font-semibold text-[#3525CD]">
            B2B Agency Lead Operations &amp; Outreach
          </p>
          <h1 className="font-headline max-w-3xl text-3xl font-bold tracking-tight text-[#1B1B24] sm:text-4xl">
            Collect local business leads, verify emails, and send evidence-backed outreach with human review.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-[#464555]">
            MRM Outreach AI combines geographic lead search, spreadsheet templates, four-state email
            checking, structured website audits, a side-by-side draft review queue, and Amazon SES
            deliverability guardrails inside one role-based workspace.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/register"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#3525CD] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2B1EB0]"
            >
              Create Workspace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E3E0F4] bg-white px-5 py-2.5 text-sm font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
            >
              See How It Works
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center px-3 py-2 text-sm font-medium text-[#3525CD] hover:underline"
            >
              Sign In to Existing Workspace
            </Link>
          </div>
        </section>

        <section className="space-y-5">
          <div className="space-y-1">
            <h2 className="font-headline text-2xl font-bold text-[#1B1B24]">
              Built for verifiable, low-bounce outreach
            </h2>
            <p className="text-sm text-[#464555]">
              Every stage produces auditable records so agencies avoid unverified lists and ungrounded AI claims.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-xl border border-[#E3E0F4] bg-white p-6 space-y-2.5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F2EFFF] text-[#3525CD]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="font-headline text-base font-semibold text-[#1B1B24]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#464555]">{item.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-[#E3E0F4] bg-[#F2EFFF] p-6 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-headline text-lg font-bold text-[#1B1B24]">
              Questions about compliance, privacy, or opt-outs?
            </h2>
            <p className="text-sm text-[#464555]">
              Review our responsible-use controls or submit a contact or data deletion request directly.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/compliance"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-white border border-[#E3E0F4] px-4 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F8F7FC]"
            >
              Read Compliance Overview
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#3525CD] px-4 py-2 text-xs font-medium text-white hover:bg-[#2B1EB0]"
            >
              Contact Team
            </Link>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
