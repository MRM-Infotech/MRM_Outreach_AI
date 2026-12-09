import Link from 'next/link';

export default function PublicFooter() {
  return (
    <footer className="border-t border-slate-800 bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <Link className="flex items-center gap-2.5 text-white" href="/">
            <img
              src="/mrm.logo.jpeg"
              alt="MRM InfoTech Logo"
              className="h-8 w-8 rounded-lg object-cover shadow-sm"
            />
            <span className="text-lg font-bold">MRM Outreach AI</span>
          </Link>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            Discover local B2B leads, run automated website &amp; SEO audits, verify emails, and export clean outreach data in one click.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-white">Product</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/">Home</Link></li>
            <li><Link className="hover:text-white" href="/features">Features</Link></li>
            <li><Link className="hover:text-white" href="/how-it-works">How It Works</Link></li>
            <li><Link className="hover:text-white" href="/pricing">Pricing</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-white">Company</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/about">About Us</Link></li>
            <li><Link className="hover:text-white" href="/contact">Contact</Link></li>
            <li><Link className="hover:text-white" href="/login">Login</Link></li>
            <li><Link className="hover:text-white" href="/register">Register</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-white">Legal</h4>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/privacy">Privacy Policy</Link></li>
            <li><Link className="hover:text-white" href="/terms">Terms of Service</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-800 py-5 text-center text-xs text-slate-500">
        © 2026 MRM Outreach AI by MRM InfoTech. All rights reserved.
      </div>
    </footer>
  );
}
