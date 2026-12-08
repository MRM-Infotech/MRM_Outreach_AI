import Link from 'next/link';
import {
  CheckCircle2,
  Compass,
  Cpu,
  Download,
  MailCheck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Compass,
    title: 'Multi-Source Chunked Lead Scraper',
    desc: 'Scan sub-areas via Serper.dev Maps, Google Places, or Gemini Grounding with automatic deduplication.',
    bullets: ['Sub-area grid coverage', 'Bulk website URL crawler', 'Zero-timeout serverless chunks'],
  },
  {
    icon: ShieldCheck,
    title: 'Deep Contact & Tech-Stack Crawler',
    desc: 'Inspect public home, contact, and about pages to uncover hidden emails, WhatsApp links, and CMS stacks.',
    bullets: ['WordPress, Shopify & Next.js detection', 'Meta Pixel & Analytics check', 'Completeness score 0–100'],
  },
  {
    icon: MailCheck,
    title: 'Four-State Email Verification',
    desc: 'Classify every business email into Valid, Risky, Invalid, or Unknown before launching outreach.',
    bullets: ['Syntax, MX & disposable checks', 'Role-account detection', 'Suppression list protection'],
  },
  {
    icon: Cpu,
    title: 'ML Conversion Scoring & Clustering',
    desc: 'Rank workspace leads with Logistic Regression, Random Forest, K-Means, and Weighted Round-Robin dispatch.',
    bullets: ['Deterministic feature signals', 'Interactive Algorithm Playground', 'Live team assignment'],
  },
  {
    icon: Sparkles,
    title: 'AI Audits & Personalized Icebreakers',
    desc: 'Generate evidence-backed website audits and tailored opening lines citing real technical gaps.',
    bullets: ['BYOK Gemini API Key Vault', 'Human draft review queue', 'Zero auto-send risk'],
  },
  {
    icon: Download,
    title: 'Pro CSV, Excel & Google Sheets Export',
    desc: 'Export sanitized workbooks in Instantly, Smartlead, Apollo, HubSpot, or full MRM sheet presets.',
    bullets: ['Formula-injection protection', 'One-click Google Sheets sync', 'Batch tag filtering'],
  },
];

export default function FeaturesPage() {
  return (
    <div className="bg-white px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">
            Built for Verifiable B2B Lead Operations
          </h1>
          <p className="mt-4 text-lg text-slate-600">
            Every workflow is engineered for clean data, transparent audit evidence, and high-deliverability outreach.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
                <f.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900">{f.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{f.desc}</p>
              <ul className="mt-4 space-y-2">
                {f.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-600" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-16 text-center">
          <Link
            href="/register"
            className="inline-flex items-center rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            Register Free Workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
