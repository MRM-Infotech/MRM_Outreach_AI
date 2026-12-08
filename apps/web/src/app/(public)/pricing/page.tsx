import Link from 'next/link';
import { Check } from 'lucide-react';

const TIERS = [
  {
    name: 'Starter',
    price: '$0',
    period: '/mo',
    desc: 'For solo founders testing local lead discovery and BYOK scraping.',
    features: [
      'Up to 250 workspace leads',
      '4-state email verification',
      'Basic website & SSL checks',
      'CSV & Excel (.xlsx) export',
    ],
    ctaLabel: 'Register Free',
    ctaHref: '/register',
    highlighted: false,
  },
  {
    name: 'Growth',
    price: '$49',
    period: '/mo',
    desc: 'For agencies running multi-area scraping, AI audits, and cold outreach.',
    features: [
      'Unlimited sub-area batch scraping',
      'Deep contact, WhatsApp & tech-stack crawler',
      'ML conversion scoring & Round-Robin dispatch',
      'Instantly, Smartlead, Apollo & HubSpot presets',
      'One-click Google Sheets sync & AI Icebreakers',
    ],
    ctaLabel: 'Start Growth Plan',
    ctaHref: '/register',
    highlighted: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    desc: 'For multi-team sales orgs needing custom limits and dedicated support.',
    features: [
      'Multi-workspace RBAC & audit trails',
      'Custom Amazon SES sending pools',
      'Dedicated onboarding & SLA',
      'Custom CRM & webhook integrations',
    ],
    ctaLabel: 'Contact Sales',
    ctaHref: '/contact',
    highlighted: false,
  },
];

export default function PricingPage() {
  return (
    <div className="bg-white px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">
            Simple, Transparent Pricing
          </h1>
          <p className="mt-4 text-lg text-slate-600">
            Start free with your own API keys (BYOK) or scale with full agency outreach automation.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-3">
          {TIERS.map((t) => (
            <div
              key={t.name}
              className={`flex flex-col justify-between rounded-2xl border p-8 ${
                t.highlighted
                  ? 'border-blue-600 bg-slate-900 text-white shadow-xl'
                  : 'border-slate-200 bg-slate-50 text-slate-900'
              }`}
            >
              <div>
                <h2 className="text-xl font-bold">{t.name}</h2>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold">{t.price}</span>
                  {t.period && (
                    <span className={t.highlighted ? 'text-slate-300' : 'text-slate-600'}>
                      {t.period}
                    </span>
                  )}
                </div>
                <p
                  className={`mt-3 text-sm ${t.highlighted ? 'text-slate-300' : 'text-slate-600'}`}
                >
                  {t.desc}
                </p>

                <ul className="mt-6 space-y-3">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm">
                      <Check
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          t.highlighted ? 'text-blue-400' : 'text-blue-600'
                        }`}
                      />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={t.ctaHref}
                className={`mt-8 block rounded-lg px-5 py-3 text-center text-sm font-semibold transition ${
                  t.highlighted
                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                    : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-100'
                }`}
              >
                {t.ctaLabel}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
