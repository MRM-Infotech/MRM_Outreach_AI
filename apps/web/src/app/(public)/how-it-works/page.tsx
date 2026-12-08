import Link from 'next/link';

const STEPS = [
  {
    num: '01',
    title: 'Search & Discover Leads',
    desc: 'Pick a niche, city, and sub-areas or paste bulk URLs. Our chunked scraper collects businesses and deduplicates them in real time.',
  },
  {
    num: '02',
    title: 'Audit & ML Score',
    desc: 'Run automated HTTP checks for HTTPS, mobile viewport, SEO tags, and tech stack, then score conversion likelihood with ML.',
  },
  {
    num: '03',
    title: 'Verify & Draft Outreach',
    desc: 'Validate email addresses across 4 states and generate personalized AI icebreakers and drafts for human approval.',
  },
  {
    num: '04',
    title: 'Export or Launch Campaigns',
    desc: 'Download Instantly/Smartlead/HubSpot CSV presets, push straight to Google Sheets, or send through Amazon SES.',
  },
];

export default function HowItWorksPage() {
  return (
    <div className="bg-white px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">How It Works</h1>
          <p className="mt-4 text-lg text-slate-600">
            Four structured stages from raw local search to verified, outreach-ready B2B pipelines.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2">
          {STEPS.map((s) => (
            <div key={s.num} className="rounded-2xl border border-slate-200 bg-slate-50 p-7">
              <span className="inline-block rounded-lg bg-blue-600 px-3 py-1 font-mono text-xs font-bold text-white">
                STEP {s.num}
              </span>
              <h2 className="mt-4 text-xl font-bold text-slate-900">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 flex justify-center gap-4">
          <Link
            href="/register"
            className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Get Started
          </Link>
          <Link
            href="/pricing"
            className="rounded-lg border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            View Pricing
          </Link>
        </div>
      </div>
    </div>
  );
}
