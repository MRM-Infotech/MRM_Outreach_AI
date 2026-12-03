import Link from "next/link";
import { Sparkles, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-neutral-950 px-6 py-12 text-center text-neutral-100">
      <Link
        href="/"
        className="mb-8 flex items-center gap-2.5 text-sm font-bold tracking-tight text-white hover:opacity-90"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
          <Sparkles className="h-5 w-5" />
        </span>
        <span>MRM Outreach AI</span>
      </Link>
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-blue-400">
        Error 404
      </p>
      <h1 className="mb-3 text-3xl font-bold tracking-tight text-white">
        Page not found
      </h1>
      <p className="mb-8 max-w-md text-sm text-neutral-400">
        The workspace page or outreach resource you requested does not exist or may have been moved.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Go to Dashboard
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-2 text-sm font-medium text-neutral-200 hover:bg-neutral-800 transition-colors"
        >
          Sign In
        </Link>
      </div>
    </div>
  );
}
