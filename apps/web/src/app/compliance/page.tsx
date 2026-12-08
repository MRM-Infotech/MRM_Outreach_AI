import React from 'react';
import Link from 'next/link';
import { PublicLayout } from '@/components/layout/PublicLayout';

export const metadata = {
  title: 'Responsible Use & Compliance | MRM Outreach AI',
  description:
    'Safeguards for B2B outreach, evidence-backed claims, opt-out handling, suppression lists, and data deletion.',
};

const SAFEGUARDS = [
  {
    title: 'Human Review Before Dispatch',
    text: 'AI drafts are never auto-sent without explicit human approval. Blocked drafts cannot be approved until resolved, and the Prompt Agent is strictly prohibited from invoking any email-sending tool.',
  },
  {
    title: 'Grounded Audit Claims',
    text: 'Website audit findings link directly to captured evidence IDs from the target business site so outreach stays factual and specific rather than fabricated.',
  },
  {
    title: 'One-Click Confirm-on-POST Unsubscribe & Global Suppression',
    text: 'Recipients can opt out via signed unsubscribe links using an explicit confirmation button (protecting against automated email link scanners). Unsubscribed, bounced, and complained addresses are added to the workspace suppression list permanently.',
  },
  {
    title: 'Deliverability Protection',
    text: 'Campaigns respect verified SPF/DKIM/DMARC domains, warm-up daily caps, sending windows, risky-email confirmation gates, and automatic pauses when hard bounce or complaint thresholds are reached.',
  },
  {
    title: 'Role Isolation & Data Deletion',
    text: 'Workspace access is enforced server-side across Admin, Manager, and Viewer roles. Viewers see masked email addresses, and anyone can request deletion or suppression via our public Data Deletion form.',
  },
];

export default function CompliancePage() {
  return (
    <PublicLayout>
      <div className="space-y-10">
        <header className="max-w-3xl space-y-3">
          <h1 className="font-headline text-3xl font-bold tracking-tight text-[#1B1B24]">
            Responsible Use &amp; Compliance
          </h1>
          <p className="text-base leading-relaxed text-[#464555]">
            MRM Outreach AI is designed strictly for lawful B2B agency communication with clear
            opt-out paths, factual claims, and strict deliverability limits.
          </p>
        </header>

        <div className="space-y-4">
          {SAFEGUARDS.map((item) => (
            <section
              key={item.title}
              className="rounded-xl border border-[#E3E0F4] bg-white p-6 space-y-2"
            >
              <h2 className="font-headline text-base font-semibold text-[#1B1B24]">{item.title}</h2>
              <p className="text-sm leading-relaxed text-[#464555]">{item.text}</p>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/data-deletion"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-[#3525CD] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2B1EB0]"
          >
            Submit Data Deletion Request
          </Link>
          <Link
            href="/privacy"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E3E0F4] bg-white px-5 py-2.5 text-sm font-medium text-[#1B1B24] hover:bg-[#F5F2FF]"
          >
            Read Privacy Policy
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
