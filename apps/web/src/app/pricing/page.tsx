import Link from 'next/link';
import { Check, Layers } from 'lucide-react';

const PLANS = [
  {
    name: 'Starter',
    price: '$0',
    period: '/month',
    desc: 'For solo founders and local validation',
    items: [
      '200 lead discoveries / month',
      'Zero-API HTTP Website Auditor',
      'UTF-8 CSV export',
      'Single workspace member',
    ],
    highlighted: false,
  },
  {
    name: 'Growth Pro',
    price: '$29',
    period: '/month',
    desc: 'For freelancers and B2B outreach teams',
    items: [
      'Unlimited prompt & location discovery',
      'Excel (.xlsx) & CSV export',
      'ML Lead Scoring & K-Means Clustering',
      'Weighted Round-Robin assignment',
    ],
    highlighted: true,
  },
  {
    name: 'Agency',
    price: '$79',
    period: '/month',
    desc: 'For agencies managing multi-rep pipelines',
    items: [
      'Multi-user RBAC (Admin, Manager, Viewer)',
      'Amazon SES & custom SMTP sending',
      'Dedicated Neon PostgreSQL RLS isolation',
      'Priority support',
    ],
    highlighted: false,
  },
];

export default function PricingPage() {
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
            <Link href="/" className="hover:text-[#181826] transition">Home</Link>
            <Link href="/features" className="hover:text-[#181826] transition">Features</Link>
            <Link href="/contact" className="hover:text-[#181826] transition">Contact</Link>
            <Link href="/login" className="hover:text-[#181826] transition">Login</Link>
            <Link
              href="/dashboard"
              className="rounded-lg bg-[#3B2FD9] px-4 py-2 text-white shadow-xs hover:bg-[#2F24B8] transition"
            >
              Dashboard
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-headline text-4xl font-extrabold tracking-tight text-[#181826]">
            Simple, Transparent Pricing
          </h1>
          <p className="mt-3 text-base text-[#5A5D72]">
            Choose the plan that fits your outbound workflow. No hidden fees.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`flex flex-col justify-between rounded-2xl border p-7 ${
                plan.highlighted
                  ? 'border-[#3B2FD9] bg-white shadow-md ring-1 ring-[#3B2FD9]/20'
                  : 'border-[#E4E6F1] bg-white shadow-2xs'
              }`}
            >
              <div>
                <h2 className="font-headline text-xl font-bold text-[#181826]">{plan.name}</h2>
                <p className="mt-1 text-xs text-[#5A5D72]">{plan.desc}</p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-headline text-4xl font-extrabold text-[#181826]">
                    {plan.price}
                  </span>
                  <span className="text-sm text-[#5A5D72]">{plan.period}</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-sm text-[#3D4055]">
                  {plan.items.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-[#3B2FD9]" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/login"
                className={`mt-8 block rounded-xl py-3 text-center text-sm font-semibold transition ${
                  plan.highlighted
                    ? 'bg-[#3B2FD9] text-white hover:bg-[#2F24B8]'
                    : 'border border-[#E4E6F1] bg-[#F8F9FD] text-[#181826] hover:bg-[#ECEEF7]'
                }`}
              >
                Get Started
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
