import Link from 'next/link';
import {
  Search,
  ShieldCheck,
  BarChart3,
  Download,
  Sparkles,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-50 to-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
            <Sparkles className="h-3.5 w-3.5" />
            B2B Lead Intelligence &amp; Automated Website Audits
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Discover Local B2B Leads, Audit Websites &amp;{' '}
            <span className="text-blue-600">Export in One Click</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">
            Enter a niche and location to find real businesses, run automated HTTP/SEO audits, score
            conversion probability with ML, and launch verified outreach.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              href="/register"
            >
              Create Free Account <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              href="/login"
            >
              Login to Workspace
            </Link>
          </div>
        </div>
      </section>

      {/* Core Features Grid */}
      <section className="border-t border-slate-100 bg-slate-50 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-slate-900">
              Everything You Need for Clean B2B Outreach
            </h2>
            <p className="mt-3 text-slate-600">
              Built for agencies and growth teams who care about verified data and deliverability.
            </p>
          </div>
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                icon: Search,
                title: 'Prompt & Location Search',
                desc: 'Discover businesses by niche, city, and custom prompt with automatic deduplication.',
              },
              {
                icon: BarChart3,
                title: 'Real Audit & ML Engine',
                desc: 'Measure SSL, mobile viewport, SEO tags, and rank leads with ML conversion scoring.',
              },
              {
                icon: Download,
                title: 'One-Click Excel & CSV Export',
                desc: 'Export verified leads, audit scores, and outreach-ready rows directly from your dashboard.',
              },
              {
                icon: ShieldCheck,
                title: '4-State Email Verification',
                desc: 'Protect sender reputation by filtering out invalid, disposable, and risky addresses.',
              },
              {
                icon: Sparkles,
                title: 'Evidence-Backed Drafts',
                desc: 'Generate personalized outreach drafts citing real website issues found during audits.',
              },
              {
                icon: CheckCircle2,
                title: 'Human Review Queue',
                desc: 'Approve, edit, or reject every draft before sending with built-in deliverability guardrails.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl rounded-2xl bg-slate-900 px-8 py-14 text-center text-white shadow-lg">
          <h2 className="text-3xl font-bold">Ready to Build Your Verified Lead Pipeline?</h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-300">
            Register your workspace in seconds and run your first automated B2B lead discovery and
            website audit.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link
              className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
              href="/register"
            >
              Register Now
            </Link>
            <Link
              className="rounded-lg border border-slate-700 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              href="/how-it-works"
            >
              See How It Works
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
