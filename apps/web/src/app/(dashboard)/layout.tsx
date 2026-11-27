import Link from "next/link";
import { Users, Kanban, Mail, Settings, UploadCloud } from "lucide-react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-zinc-50 dark:bg-zinc-900">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 flex flex-col justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-2 px-2">
            <div className="h-7 w-7 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-sm">
              M
            </div>
            <span className="font-bold text-sm tracking-tight text-zinc-900 dark:text-zinc-100">
              MRM Outreach AI
            </span>
          </div>

          <nav className="space-y-1">
            <Link
              href="/leads"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <Users className="h-4 w-4" />
              <span>Leads Management</span>
            </Link>

            <Link
              href="/pipeline"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <Kanban className="h-4 w-4 text-blue-600" />
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">Lead Pipeline</span>
            </Link>

            <Link
              href="/campaigns"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <Mail className="h-4 w-4" />
              <span>Campaigns & Email</span>
            </Link>

            <Link
              href="/settings"
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <Settings className="h-4 w-4" />
              <span>SMTP & Settings</span>
            </Link>
          </nav>
        </div>

        <div className="px-2 text-[11px] text-zinc-400">
          v0.5.0 • Multi-tenant SaaS
        </div>
      </aside>

      <main className="flex-1 p-6 overflow-y-auto">{children}</main>
    </div>
  );
}
