'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  Ban,
  BarChart3,
  Bell,
  Bot,
  ChevronDown,
  Compass,
  Cpu,
  Download,
  FileSpreadsheet,
  Globe,
  Home,
  Layers,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Search,
  Server,
  Settings,
  ShieldCheck,
  TrendingUp,
  Upload,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import type { Permission, WorkspaceRole } from '@/contracts';
import { useAuth } from '@/lib/auth-context';
import { isMocksEnabled } from '@/lib/env';
import { SiteFooter } from './site-footer';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
  section: 'core' | 'outreach' | 'admin';
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Home / Dashboard', href: '/dashboard', icon: Home, permission: 'dashboard:read', section: 'core' },
  { label: 'Leads & CRM', href: '/leads', icon: Users, permission: 'leads:read', section: 'core' },
  { label: 'Import Wizard', href: '/imports', icon: Upload, permission: 'imports:manage', section: 'core' },
  { label: 'Area Search (Places)', href: '/search', icon: Compass, permission: 'search:run', section: 'core' },
  { label: 'Templates Studio', href: '/templates', icon: FileSpreadsheet, permission: 'templates:manage', section: 'core' },
  { label: 'Exports Manager', href: '/exports', icon: Download, permission: 'exports:manage', section: 'core' },
  { label: 'AI Website Audits', href: '/analysis', icon: ShieldCheck, permission: 'audits:read', section: 'outreach' },
  { label: 'Draft Review', href: '/email-studio', icon: Mail, permission: 'drafts:read', section: 'outreach' },
  { label: 'Campaigns', href: '/campaigns', icon: Megaphone, permission: 'campaigns:read', section: 'outreach' },
  { label: 'Intelligence & ML Hub', href: '/intelligence', icon: Cpu, permission: 'dashboard:read', section: 'outreach' },
  { label: 'Prompt Agent', href: '/agent', icon: Bot, permission: 'agent:read', section: 'outreach' },
  { label: 'Analytics', href: '/analytics', icon: BarChart3, permission: 'dashboard:read', section: 'outreach' },
  { label: 'Settings', href: '/settings', icon: Settings, permission: 'workspace:settings', section: 'admin' },
  { label: 'Sending Domains', href: '/sending-accounts', icon: Globe, permission: 'sending:manage', section: 'admin' },
  { label: 'Suppressions', href: '/suppressions', icon: Ban, permission: 'suppressions:manage', section: 'admin' },
  { label: 'Users & Roles', href: '/settings/users', icon: Users, permission: 'admin:users', section: 'admin' },
  { label: 'Jobs Queue', href: '/jobs', icon: Server, permission: 'admin:jobs', section: 'admin' },
  { label: 'Activity Log', href: '/activity', icon: ScrollText, permission: 'admin:audit_logs', section: 'admin' },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Intelligence & ML',
  '/dashboard': 'Intelligence & ML',
  '/intelligence': 'Intelligence & ML',
  '/leads': 'Leads & CRM',
  '/imports': 'Import Wizard',
  '/search': 'Area Search (Places)',
  '/templates': 'Templates Studio',
  '/exports': 'Exports Manager',
  '/analysis': 'AI Website Audits',
  '/email-studio': 'Draft Review',
  '/campaigns': 'Campaigns',
  '/agent': 'Prompt Agent',
  '/analytics': 'Analytics',
  '/sending-accounts': 'Sending Domains',
  '/suppressions': 'Suppressions',
  '/settings/users': 'Users & Roles',
  '/settings/profile': 'Profile & Security',
  '/jobs': 'Jobs Queue',
  '/activity': 'Activity Log',
  '/settings': 'Settings',
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, organization, role, permissions, logout, switchMockRole, isAuthenticated } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  const showMockRoleSwitcher = process.env.NODE_ENV !== 'production' && isMocksEnabled();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const isActive = (href: string) =>
    href === '/dashboard'
      ? pathname === '/' || pathname === '/dashboard'
      : pathname === href || pathname.startsWith(`${href}/`);

  const currentTitle =
    Object.entries(ROUTE_TITLES)
      .sort((a, b) => b[0].length - a[0].length)
      .find(([route]) => (route === '/' ? pathname === '/' : pathname === route || pathname.startsWith(`${route}/`)))?.[1] ??
    'Workspace';

  const visibleItems = NAV_ITEMS.filter((item) =>
    isAuthenticated ? permissions.includes(item.permission) : item.section !== 'admin',
  );
  const coreItems = visibleItems.filter((i) => i.section === 'core');
  const outreachItems = visibleItems.filter((i) => i.section === 'outreach');
  const adminItems = visibleItems.filter((i) => i.section === 'admin');

  const initials = (user?.name || 'MR')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    router.push(`/leads?search=${encodeURIComponent(globalSearch.trim())}`);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F5F6FB] text-[#181826]">
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-[#120F28]/60 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Deep Navy/Indigo Sidebar matching visual target */}
      <aside
        id="primary-navigation-drawer"
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 flex h-full shrink-0 flex-col justify-between bg-[#161233] text-[#C8C5E2] transition-all duration-200 ease-out lg:static ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Brand Header (shrink-0) */}
          <div className={`flex shrink-0 items-center justify-between pt-5 pb-4 ${collapsed ? 'px-3 justify-center' : 'px-4'}`}>
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              title="MRM Outreach AI"
              className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-white"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#635BFF] to-[#3B2FD9] text-white shadow-md">
                <Layers className="h-5 w-5" aria-hidden="true" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="font-headline truncate text-[15px] font-bold tracking-tight text-white">
                    MRM Outreach AI
                  </p>
                  <p className="truncate text-[11px] text-[#9E9AC0]">
                    Outbound OS · MRM InfoTech
                  </p>
                </div>
              )}
            </Link>

            {!collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9E9AC0] hover:bg-white/10 hover:text-white lg:inline-flex"
              >
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#C8C5E2] hover:bg-white/10 lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {collapsed && (
            <div className="hidden justify-center pb-3 lg:flex">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9E9AC0] hover:bg-white/10 hover:text-white"
              >
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Workspace Selector (shrink-0) */}
          {!collapsed && (
            <div className="shrink-0 px-4 pb-4">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 text-xs font-medium text-white">
                <span className="truncate">{organization?.name ?? 'MRM InfoTech'}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[#9E9AC0]" aria-hidden="true" />
              </div>
            </div>
          )}

          {/* Independently Scrollable Navigation Links */}
          <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4" aria-label="Workspace sections">
            {coreItems.length > 0 && (
              <div className="space-y-1">
                {!collapsed && (
                  <p className="px-3.5 pb-1 text-[10px] font-semibold tracking-wider text-[#8F8BB8] uppercase">
                    Core Workflow
                  </p>
                )}
                {coreItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[40px] items-center rounded-xl py-2 text-[13px] font-medium transition-colors ${
                        collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
                      } ${
                        active
                          ? 'bg-[#3B2FD9] text-white shadow-sm'
                          : 'text-[#C8C5E2] hover:bg-white/[0.07] hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-[17px] w-[17px] shrink-0 ${active ? 'text-white' : 'text-[#8F8BB8]'}`}
                        aria-hidden="true"
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            )}

            {outreachItems.length > 0 && (
              <div className="space-y-1 border-t border-white/10 pt-3">
                {!collapsed && (
                  <p className="px-3.5 pb-1 text-[10px] font-semibold tracking-wider text-[#8F8BB8] uppercase">
                    Outreach &amp; AI
                  </p>
                )}
                {outreachItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[40px] items-center rounded-xl py-2 text-[13px] font-medium transition-colors ${
                        collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
                      } ${
                        active
                          ? 'bg-[#3B2FD9] text-white shadow-sm'
                          : 'text-[#C8C5E2] hover:bg-white/[0.07] hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-[17px] w-[17px] shrink-0 ${active ? 'text-white' : 'text-[#8F8BB8]'}`}
                        aria-hidden="true"
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            )}

            {adminItems.length > 0 && (
              <div className="space-y-1 border-t border-white/10 pt-3">
                {!collapsed && (
                  <p className="px-3.5 pb-1 text-[10px] font-semibold tracking-wider text-[#8F8BB8] uppercase">
                    Administration
                  </p>
                )}
                {adminItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[38px] items-center rounded-xl py-2 text-[13px] font-medium transition-colors ${
                        collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
                      } ${
                        active
                          ? 'bg-[#3B2FD9] text-white shadow-sm'
                          : 'text-[#C8C5E2] hover:bg-white/[0.07] hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-[17px] w-[17px] shrink-0 ${active ? 'text-white' : 'text-[#8F8BB8]'}`}
                        aria-hidden="true"
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            )}
          </nav>
        </div>

        {/* Sidebar Profile Footer (shrink-0) */}
        <div className="shrink-0 border-t border-white/10 bg-[#120F2B] p-3.5">
          <div className={`flex items-center gap-2 ${collapsed ? 'flex-col justify-center' : 'justify-between'}`}>
            <Link
              href="/settings/profile"
              onClick={() => setMobileOpen(false)}
              title={collapsed ? `${user?.name ?? 'User'} (${role.toLowerCase()})` : undefined}
              className={`flex min-w-0 items-center gap-2.5 rounded-lg p-1 hover:bg-white/5 ${collapsed ? 'justify-center' : 'flex-1'}`}
            >
              <div
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#635BFF] to-[#3B2FD9] text-xs font-bold text-white"
              >
                {initials}
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    {user?.name ?? 'Workspace User'}
                  </p>
                  <p className="truncate text-[11px] text-[#9E9AC0] capitalize">
                    {role.toLowerCase()}
                  </p>
                </div>
              )}
            </Link>

            {isAuthenticated ? (
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#9E9AC0] transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <Link
                href="/login"
                aria-label="Sign in"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#3B2FD9] text-white hover:bg-[#3525CD]"
              >
                <UserCircle className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Main Column — Fixed Top Header + Independently Scrollable Main */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top White Utility Header */}
        <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E4E6F1] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E4E6F1] text-[#5A5D72] hover:bg-[#F5F6FB] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="hidden shrink-0 items-center gap-1.5 text-sm md:flex">
              <span className="text-[#5A5D72]">
                {organization?.name?.split(' ')[0] ?? 'Sylhet HQ'}
              </span>
              <span className="text-[#B4B7C9]">/</span>
              <span className="font-headline font-semibold text-[#181826]">{currentTitle}</span>
            </div>

            <form onSubmit={handleGlobalSearch} className="relative ml-0 max-w-md flex-1 md:ml-4">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8C8FA6]"
                aria-hidden="true"
              />
              <label htmlFor="topbar-global-search" className="sr-only">
                Search leads, ML predictions, or algorithms
              </label>
              <input
                id="topbar-global-search"
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search leads, ML predictions, or algorithms..."
                className="w-full rounded-xl border border-[#E4E6F1] bg-[#F8F9FD] py-2 pr-3 pl-9 text-xs text-[#181826] placeholder:text-[#8C8FA6] focus:border-[#3525CD] focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          {/* Right Status Badges */}
          <div className="flex shrink-0 items-center gap-2">
            {showMockRoleSwitcher && (
              <div
                role="group"
                aria-label="Mock role switcher"
                className="hidden items-center gap-1 rounded-lg border border-[#E4E6F1] bg-[#F8F9FD] p-0.5 xl:inline-flex"
              >
                {(['ADMIN', 'MANAGER', 'VIEWER'] as WorkspaceRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => void switchMockRole(r)}
                    className={`rounded-md px-2 py-1 text-[10px] font-semibold transition ${
                      role === r
                        ? 'bg-[#3525CD] text-white'
                        : 'text-[#5A5D72] hover:bg-white hover:text-[#181826]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#5A5D72] hover:bg-[#F5F6FB]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-rose-500" />
            </button>

            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              ML Engine: Online · 4 Models Active
            </span>

            <span className="hidden items-center gap-1.5 rounded-full border border-[#E4E6F1] bg-[#F8F9FD] px-3 py-1 text-[11px] font-medium text-[#3D4055] xl:inline-flex">
              <TrendingUp className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
              Zero-API Local ML Ready
            </span>

            <Link
              href="/settings"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E4E6F1] bg-white px-3 text-xs font-medium text-[#181826] hover:bg-[#F5F6FB]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-[#5A5D72]" aria-hidden="true" />
              <span className="hidden sm:inline">Workspace</span>
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          {children}
          <SiteFooter />
        </main>
      </div>
    </div>
  );
}
