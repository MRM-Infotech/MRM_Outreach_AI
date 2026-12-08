'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  Ban,
  BarChart3,
  Bot,
  Compass,
  Download,
  FileSpreadsheet,
  Globe,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Server,
  Settings,
  ShieldCheck,
  Upload,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import type { Permission, WorkspaceRole } from '@/contracts';
import { useAuth } from '@/lib/auth-context';
import { isMocksEnabled } from '@/lib/env';
import { Button } from '@/components/ui/button';
import { SiteFooter } from './site-footer';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: Permission;
  section: 'workspace' | 'admin';
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/', icon: LayoutDashboard, permission: 'dashboard:read', section: 'workspace' },
  { label: 'Leads', href: '/leads', icon: Users, permission: 'leads:read', section: 'workspace' },
  { label: 'Import Wizard', href: '/imports', icon: Upload, permission: 'imports:manage', section: 'workspace' },
  { label: 'Area Search', href: '/search', icon: Compass, permission: 'search:run', section: 'workspace' },
  { label: 'Templates', href: '/templates', icon: FileSpreadsheet, permission: 'templates:manage', section: 'workspace' },
  { label: 'Exports', href: '/exports', icon: Download, permission: 'exports:manage', section: 'workspace' },
  { label: 'AI Audits', href: '/analysis', icon: ShieldCheck, permission: 'audits:read', section: 'workspace' },
  { label: 'Draft Review', href: '/email-studio', icon: Mail, permission: 'drafts:read', section: 'workspace' },
  { label: 'Campaigns', href: '/campaigns', icon: Megaphone, permission: 'campaigns:read', section: 'workspace' },
  { label: 'Prompt Agent', href: '/agent', icon: Bot, permission: 'agent:read', section: 'workspace' },
  { label: 'Analytics', href: '/analytics', icon: BarChart3, permission: 'dashboard:read', section: 'workspace' },
  { label: 'Sending Domains', href: '/sending-accounts', icon: Globe, permission: 'sending:manage', section: 'admin' },
  { label: 'Suppressions', href: '/suppressions', icon: Ban, permission: 'suppressions:manage', section: 'admin' },
  { label: 'Users & Roles', href: '/settings/users', icon: Users, permission: 'admin:users', section: 'admin' },
  { label: 'Jobs Queue', href: '/jobs', icon: Server, permission: 'admin:jobs', section: 'admin' },
  { label: 'Activity Log', href: '/activity', icon: ScrollText, permission: 'admin:audit_logs', section: 'admin' },
  { label: 'Settings & Keys', href: '/settings', icon: Settings, permission: 'workspace:settings', section: 'admin' },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Workspace Home',
  '/dashboard': 'Dashboard',
  '/leads': 'Leads Directory',
  '/imports': 'Import Wizard',
  '/search': 'Area Search',
  '/templates': 'Sheet Templates',
  '/exports': 'Excel Exports',
  '/analysis': 'AI Website Audits',
  '/email-studio': 'Draft Review Queue',
  '/campaigns': 'Outreach Campaigns',
  '/agent': 'Prompt Agent',
  '/analytics': 'Analytics & Funnel',
  '/sending-accounts': 'Sending Domains',
  '/suppressions': 'Suppression List',
  '/settings/users': 'Users & Roles',
  '/settings/profile': 'Profile & Security',
  '/jobs': 'Background Jobs',
  '/activity': 'Activity Log',
  '/settings': 'Workspace Settings',
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, organization, role, permissions, logout, switchMockRole, isAuthenticated } =
    useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const showMockRoleSwitcher = process.env.NODE_ENV !== 'production' && isMocksEnabled();

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  const currentTitle =
    Object.entries(ROUTE_TITLES)
      .sort((a, b) => b[0].length - a[0].length)
      .find(([route]) => isActive(route))?.[1] ?? 'Workspace';

  // When signed out (e.g. unauthenticated preview before Step 2 login), show minimal workspace links
  const visibleItems = NAV_ITEMS.filter((item) =>
    isAuthenticated ? permissions.includes(item.permission) : item.section === 'workspace',
  );
  const workspaceItems = visibleItems.filter((i) => i.section === 'workspace');
  const adminItems = visibleItems.filter((i) => i.section === 'admin');

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const initials = (user?.name || 'MR')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-[#F8F7FC] text-[#1B1B24]">
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-[#1B1B24]/40 lg:hidden"
        />
      )}

      <aside
        id="primary-navigation-drawer"
        data-testid="mobile-nav-drawer"
        data-open={mobileOpen ? 'true' : 'false'}
        aria-label="Primary navigation"
        className={`fixed top-0 left-0 z-40 flex h-screen shrink-0 flex-col justify-between border-r border-[#E3E0F4] bg-white transition-[width,transform] duration-200 ease-out lg:sticky ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-64'
        } w-64 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[#E3E0F4] px-4">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              aria-label="MRM Outreach AI Home"
              className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-[#3525CD]"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3525CD] text-white">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </div>
              {!collapsed && (
                <div className="flex flex-col">
                  <span className="font-headline text-sm leading-tight font-semibold text-[#1B1B24]">
                    MRM Outreach
                  </span>
                  <span className="text-[11px] font-medium text-[#464555]">
                    {organization?.name ?? 'AI Outbound OS'}
                  </span>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              aria-expanded={!collapsed}
              className="hidden h-8 w-8 items-center justify-center rounded-md text-[#464555] transition-colors hover:bg-[#F5F2FF] hover:text-[#1B1B24] lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-testid="mobile-menu-close"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[#464555] hover:bg-[#F5F2FF] lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <nav className="flex-1 space-y-4 overflow-y-auto p-3" aria-label="Workspace sections">
            <div className="space-y-0.5">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#464555] uppercase">
                  Workspace
                </p>
              )}
              {workspaceItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`group relative flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors sm:min-h-[36px] ${
                      active
                        ? 'bg-[#F2EFFF] text-[#3525CD]'
                        : 'text-[#464555] hover:bg-[#F5F2FF] hover:text-[#1B1B24]'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>

            {adminItems.length > 0 && (
              <div className="space-y-0.5 border-t border-[#E3E0F4] pt-3">
                {!collapsed && (
                  <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#464555] uppercase">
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
                      aria-current={active ? 'page' : undefined}
                      className={`group relative flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors sm:min-h-[36px] ${
                        active
                          ? 'bg-[#F2EFFF] text-[#3525CD]'
                          : 'text-[#464555] hover:bg-[#F5F2FF] hover:text-[#1B1B24]'
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            )}
          </nav>
        </div>

        {/* User Footer with Profile link & Sign Out */}
        <div className="shrink-0 space-y-2 border-t border-[#E3E0F4] p-3">
          <Link
            href="/settings/profile"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-[#F5F2FF]"
          >
            <div
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3525CD] text-xs font-semibold text-white"
            >
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-[#1B1B24]">
                  {user?.name ?? 'Guest Session'}
                </p>
                <p className="truncate font-mono text-[11px] text-[#464555]">Role: {role}</p>
              </div>
            )}
          </Link>

          {!collapsed && (
            <div className="flex items-center gap-1.5">
              {isAuthenticated ? (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={loggingOut}
                  loadingText="Signing out..."
                  onClick={handleLogout}
                  className="w-full"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </Button>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#3525CD] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2B1EB0] sm:min-h-[34px]"
                >
                  <UserCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign in
                </Link>
              )}
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#E3E0F4] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              data-testid="mobile-menu-button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-controls="primary-navigation-drawer"
              aria-expanded={mobileOpen}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#E3E0F4] text-[#464555] hover:bg-[#F5F2FF] lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden text-xs text-[#464555] sm:inline">
                {organization?.name ?? 'Workspace'}
              </span>
              <span className="hidden text-[#464555] sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-headline truncate text-base font-semibold text-[#1B1B24]">
                {currentTitle}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {showMockRoleSwitcher && (
              <div
                role="group"
                aria-label="Development mock role switcher"
                className="hidden items-center gap-1 rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-0.5 md:inline-flex"
              >
                {(['ADMIN', 'MANAGER', 'VIEWER'] as WorkspaceRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => void switchMockRole(r)}
                    aria-pressed={role === r}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      role === r
                        ? 'bg-[#3525CD] text-white'
                        : 'text-[#464555] hover:bg-white hover:text-[#1B1B24]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}

            <Link
              href="/welcome"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#E3E0F4] bg-white px-3 py-1.5 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[36px]"
            >
              <Activity className="h-3.5 w-3.5 text-[#3525CD]" aria-hidden="true" />
              <span className="hidden sm:inline">Public Site</span>
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1">{children}</main>
        <SiteFooter />
      </div>
    </div>
  );
}
