'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  Briefcase,
  Command,
  FileSpreadsheet,
  Globe,
  Kanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  PenTool,
  Search,
  Settings,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { Organization, User } from '@/lib/auth-api';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'AI Lead Agent', href: '/agent', icon: Bot, badge: 'v1.1' },
  { label: 'Leads & Emails', href: '/leads', icon: Users },
  { label: 'Template Mapper', href: '/templates', icon: FileSpreadsheet },
  { label: 'Campaigns', href: '/campaigns', icon: Mail },
  { label: 'Settings', href: '/settings', icon: Settings },
];

const SECONDARY_NAV_ITEMS: NavItem[] = [
  { label: 'Scraper & Import', href: '/imports', icon: Globe },
  { label: 'Pipeline', href: '/pipeline', icon: Kanban },
  { label: 'AI Analysis', href: '/analysis', icon: Sparkles },
  { label: 'Email Studio', href: '/email-studio', icon: PenTool },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'MRM Services', href: '/services', icon: Briefcase },
  { label: 'Suppressions', href: '/suppressions', icon: ShieldBan },
];

interface AppShellProps {
  children: React.ReactNode;
  currentUser?: User | null;
  currentOrg?: Organization | null;
  sessionExpired?: boolean;
  onOpenCommandMenu?: () => void;
  onLogout?: () => void;
  footer?: React.ReactNode;
}

export default function AppShell({
  children,
  currentUser,
  currentOrg,
  sessionExpired = false,
  onOpenCommandMenu,
  onLogout,
  footer,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    href === '/dashboard'
      ? pathname === '/dashboard' || pathname === '/'
      : pathname === href || pathname?.startsWith(`${href}/`);

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        className={`group flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
          active
            ? 'bg-[#C6F432]/12 text-white ring-1 ring-[#C6F432]/35'
            : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              active ? 'text-[#C6F432]' : 'text-zinc-500 group-hover:text-zinc-200'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge && (
          <span className="rounded-full bg-[#C6F432]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#C6F432]">
            {item.badge}
          </span>
        )}
      </Link>
    );
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-4">
      <div className="space-y-5">
        {/* Brand */}
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-2 pt-1"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C6F432] text-[#0B0B0C] shadow-[0_0_24px_-4px_rgba(198,244,50,0.65)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-white">MRM Outreach</p>
            <p className="truncate font-mono text-[10px] tracking-wider text-zinc-400 uppercase">
              {currentOrg?.name || 'AI Workspace · v1.1'}
            </p>
          </div>
        </Link>

        {/* Quick Search / Command Menu */}
        {onOpenCommandMenu && (
          <button
            type="button"
            onClick={onOpenCommandMenu}
            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-zinc-400 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-zinc-500" />
              <span>Search or jump to...</span>
            </span>
            <span className="flex items-center gap-0.5 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              <Command className="h-2.5 w-2.5" />
              <span>K</span>
            </span>
          </button>
        )}

        {/* Primary Navigation */}
        <nav aria-label="Workspace navigation" className="space-y-1">
          {PRIMARY_NAV_ITEMS.map(renderNavItem)}
        </nav>

        {/* Secondary Modules */}
        <div className="space-y-1 border-t border-white/10 pt-4">
          <p className="px-3 pb-1 font-mono text-[10px] tracking-wider text-zinc-500 uppercase">
            Modules
          </p>
          {SECONDARY_NAV_ITEMS.map(renderNavItem)}
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {/* Bottom Guardrail Pill */}
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 text-xs">
          <div className="flex items-center gap-2 font-medium text-white">
            <ShieldCheck className="h-4 w-4 text-[#C6F432]" />
            <span>Human Approval Active</span>
          </div>
          <p className="mt-1 leading-relaxed text-zinc-400">
            Bounded 6-tool agent. Direct email sending is permanently gated.
          </p>
        </div>

        {/* User Card */}
        {(currentUser || onLogout) && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-xs font-bold text-white uppercase">
                {currentUser?.name ? currentUser.name.substring(0, 2) : 'U'}
              </div>
              <div className="min-w-0 text-xs">
                <div className="truncate font-semibold text-white">
                  {currentUser?.name || 'Workspace Member'}
                </div>
                <div className="truncate text-[10px] text-zinc-400">
                  {currentUser?.email || 'Sign in required'}
                </div>
              </div>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                title="Sign out"
                className="shrink-0 rounded-lg p-1.5 text-zinc-400 transition hover:bg-red-500/10 hover:text-red-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#0B0B0C] text-white">
      {/* Ambient Liquid Glass Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="liquid-orb-lime absolute -top-28 -left-24 h-96 w-96 rounded-full" />
        <div className="liquid-orb-cool absolute right-[-6rem] bottom-[-6rem] h-[28rem] w-[28rem] rounded-full" />
      </div>

      <div className="relative z-10 flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-[#0B0B0C]/70 backdrop-blur-xl lg:block">
          <div className="sticky top-0 h-screen">{SidebarContent}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/75 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-white/10 bg-[#121316]">
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="absolute top-4 right-4 z-10 rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
              {SidebarContent}
            </div>
          </div>
        )}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-[#0B0B0C]/75 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-200 hover:bg-white/10 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-zinc-300 sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-[#C6F432]" />
                <span>RLS Multi-Tenant Session</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {onOpenCommandMenu && (
                <button
                  type="button"
                  onClick={onOpenCommandMenu}
                  aria-label="Search workspace"
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-zinc-300 transition hover:bg-white/10 lg:hidden"
                >
                  <Search className="h-4 w-4" />
                </button>
              )}
              <Link
                href="/templates"
                className="hidden rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10 sm:inline-flex"
              >
                New Export
              </Link>
              <Link
                href="/agent"
                className="btn-lime inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs"
              >
                <Bot className="h-3.5 w-3.5" />
                Launch Agent
              </Link>
            </div>
          </header>

          {/* Session Expired Banner */}
          {sessionExpired && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2 text-xs text-amber-300"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Your session has expired or you are not signed in. Please sign in to continue.
                </span>
              </div>
              <Link href="/login" className="font-semibold text-[#C6F432] underline">
                Sign In
              </Link>
            </div>
          )}

          {/* Route Content */}
          <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
            {children}
          </main>

          {footer}
        </div>
      </div>
    </div>
  );
}
