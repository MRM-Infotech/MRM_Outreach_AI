import React from 'react';
import Link from 'next/link';
import { PublicLayout } from '@/components/layout/PublicLayout';

export const metadata = {
  title: 'How It Works | MRM Outreach AI',
  description:
    'Step-by-step workflow from local business discovery to verified Excel exports and human-reviewed Amazon SES campaigns.',
};

const STEPS = [
  {
    number: '01',
    title: 'Collect Leads via Area Search or Spreadsheet Import',
    detail:
      'Start an area search by city and category with optional exclusion of already-functional websites, or upload an existing .csv / .xlsx spreadsheet through the Import Wizard with column mapping and a 20-row validation preview.',
  },
  {
    number: '02',
    title: 'Classify Websites & Check Every Email Address',
    detail:
      'Each lead website is classified across five states (No Website, Social Only, Broken, Outdated, Functional) using six deterministic quality checks. Emails are checked into Valid, Risky, Invalid, or Unknown states with reason codes and typo suggestions.',
  },
  {
    number: '03',
    title: 'Export Template-Locked XLSX or Run AI Website Audits',
    detail:
      'Download formula-safe Excel workbooks matching your custom column order, or run an AI audit on weak websites where each finding references a captured evidence ID and severity level.',
  },
  {
    number: '04',
    title: 'Review Every Draft Side-by-Side & Dispatch via Amazon SES',
    detail:
      'Review AI-written outreach drafts beside the lead details and audit evidence using keyboard shortcuts and a sampling rule for bulk approval. Campaigns enforce daily caps, schedule windows, suppression checks, and automatic pauses on bounce or complaint thresholds.',
  },
];

export default function HowItWorksPage() {
  return (
    <PublicLayout>
      <div className="space-y-10">
        <header className="max-w-3xl space-y-3">
          <h1 className="font-headline text-3xl font-bold tracking-tight text-[#1B1B24]">
            How MRM Outreach AI Works
          </h1>
          <p className="text-base leading-relaxed text-[#464555]">
            A transparent four-stage workflow designed so humans stay in control of data quality,
            messaging accuracy, and sending reputation.
          </p>
        </header>

        <ol className="space-y-4">
          {STEPS.map((step) => (
            <li
              key={step.number}
              className="rounded-xl border border-[#E3E0F4] bg-white p-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-6"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F2EFFF] font-mono text-sm font-bold text-[#3525CD]">
                {step.number}
              </span>
              <div className="space-y-1.5">
                <h2 className="font-headline text-lg font-semibold text-[#1B1B24]">
                  {step.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#464555]">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/features"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[#3525CD] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2B1EB0]"
          >
            Explore All Features
          </Link>
          <Link
            href="/compliance"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E3E0F4] bg-white px-5 py-2.5 text-sm font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
          >
            Responsible Use &amp; Compliance
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
