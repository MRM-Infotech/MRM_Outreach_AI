import React from 'react';
import Link from 'next/link';
import { PublicLayout } from '@/components/layout/PublicLayout';

export const metadata = {
  title: 'Features | MRM Outreach AI',
  description:
    'Role-based workspace features for lead discovery, verification, AI auditing, draft review, prompt automation, and SES deliverability.',
};

const FEATURE_GROUPS = [
  {
    heading: 'Lead Discovery & Ingestion',
    items: [
      'Area search by city, category, and keyword with geographic grid coverage tracking.',
      'CSV and Excel (.xlsx) Import Wizard with column mapping, 20-row preview, duplicate counts, and downloadable rejected-row reports.',
      'Field provenance tracking showing where business attributes came from and confidence levels.',
    ],
  },
  {
    heading: 'Verification & Excel Exports',
    items: [
      'Four-state email status checks (Valid, Risky, Invalid, Unknown) with reason codes and typo suggestions.',
      'Explicit confirmation dialog before including risky email addresses in exports or campaigns.',
      'Reusable spreadsheet templates and authenticated, expiring XLSX downloads with spreadsheet formula neutralization.',
    ],
  },
  {
    heading: 'AI Audits & Side-by-Side Draft Review',
    items: [
      'Six deterministic website checks (reachability, HTTPS, mobile viewport, CTA, SEO meta, load speed) paired with evidence-cited audit findings.',
      'Plain-text default draft review queue with DOMPurify-sanitized HTML preview, blocked-draft guardrails, and keyboard shortcuts.',
      'Bounded Prompt Agent that previews execution steps and estimated cost for approval and can never send email.',
    ],
  },
  {
    heading: 'Deliverability, Roles & Governance',
    items: [
      'Single role-based application supporting Admin, Manager, and Viewer roles with email masking for Viewers.',
      'Amazon SES campaign scheduling, daily send caps, SPF/DKIM/DMARC domain checks, and automatic pause on bounce or complaint spikes.',
      'Global suppression list, immutable activity audit log, and background jobs visibility for Admins.',
    ],
  },
];

export default function FeaturesPage() {
  return (
    <PublicLayout>
      <div className="space-y-10">
        <header className="max-w-3xl space-y-3">
          <h1 className="font-headline text-3xl font-bold tracking-tight text-[#1B1B24]">
            Platform Features
          </h1>
          <p className="text-base leading-relaxed text-[#464555]">
            Every capability in MRM Outreach AI is built to keep lead collection, verification,
            auditing, and outreach auditable inside one workspace.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {FEATURE_GROUPS.map((group) => (
            <section
              key={group.heading}
              className="rounded-xl border border-[#E3E0F4] bg-white p-6 space-y-3"
            >
              <h2 className="font-headline text-lg font-semibold text-[#1B1B24]">
                {group.heading}
              </h2>
              <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#464555]">
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/register"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[#3525CD] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2B1EB0]"
          >
            Create Workspace
          </Link>
          <Link
            href="/contact"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E3E0F4] bg-white px-5 py-2.5 text-sm font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
          >
            Ask a Question
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
