import Link from 'next/link';
import { ShieldCheck, Sparkles, Users } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="bg-white px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-12">
        <div className="text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">
            About MRM InfoTech
          </h1>
          <p className="mt-4 text-lg text-slate-600">
            We build practical, evidence-first B2B lead intelligence and outreach software for modern digital agencies.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 space-y-4">
          <h2 className="text-2xl font-bold text-slate-900">Our Mission</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            Cold outreach fails when teams blast unverified email lists with generic templates. MRM Outreach AI was built to fix that from first principles: collect real local business records, verify every email across four deliverability states, audit each website for concrete technical gaps, and keep humans in control before any message is sent.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: 'Evidence Over Guesswork',
              desc: 'Every audit claim and AI draft links back to real signals captured from the target website.',
            },
            {
              icon: Sparkles,
              title: 'Zero-Waste Automation',
              desc: 'Run deterministic ML scoring and BYOK scraping with complete cost and quota transparency.',
            },
            {
              icon: Users,
              title: 'Human-First Guardrails',
              desc: 'Role-based approvals, suppression lists, and bounce auto-pause protect your domain reputation.',
            },
          ].map((v) => (
            <div key={v.title} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <v.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">{v.title}</h3>
              <p className="mt-2 text-sm text-slate-600">{v.desc}</p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Link
            href="/contact"
            className="inline-flex items-center rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Get in Touch
          </Link>
        </div>
      </div>
    </div>
  );
}
