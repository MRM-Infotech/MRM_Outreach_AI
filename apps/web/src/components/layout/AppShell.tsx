'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  Bot,
  ChevronDown,
  FileSpreadsheet,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Mail,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: '/', icon: LayoutDashboard },
  { label: 'AI Lead Agent', href: '/agent', icon: Bot, badge: 'v1.1' },
  { label: 'Leads Database', href: '/leads', icon: Users },
  { label: 'Import / Export', href: '/templates', icon: FileSpreadsheet },
  { label: 'Campaigns & Drafts', href: '/campaigns', icon: Megaphone },
  { label: 'Settings', href: '/settings', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/agent': 'AI Lead Agent',
  '/leads': 'Leads Database',
  '/templates': 'Import / Export',
  '/campaigns': 'Campaigns & Drafts',
  '/settings': 'Settings',
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  const currentTitle =
    Object.entries(ROUTE_TITLES).find(([route]) => isActive(route))?.[1] ?? 'Workspace';

  return (
    <div className="flex min-h-screen bg-[#F8F7FC] text-[#1B1B24]">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-[#302F39]/40 lg:hidden"
        />
      )}

      {/* Collapsible Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`fixed top-0 left-0 z-40 flex h-screen shrink-0 flex-col justify-between border-r border-[#E3E0F4] bg-white transition-[width,transform] duration-200 ease-out lg:sticky ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-60'
        } w-60 ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div>
          {/* Brand Header */}
          <div className="flex h-16 items-center justify-between gap-2 border-b border-[#E3E0F4] px-4">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 rounded focus-visible:outline-2 focus-visible:outline-[#3525CD]"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3525CD] text-white">
                <Layers className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="flex flex-col">
                  <span className="font-headline text-sm leading-tight font-semibold text-[#1B1B24]">
                    MRM Outreach
                  </span>
                  <span className="text-[11px] font-medium text-[#464555]">AI Outbound OS</span>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              aria-expanded={!collapsed}
              className="hidden h-7 w-7 items-center justify-center rounded-md text-[#464555] transition-colors hover:bg-[#F5F2FF] hover:text-[#1B1B24] lg:inline-flex"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#464555] hover:bg-[#F5F2FF] lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#F2EFFF] text-[#3525CD]'
                      : 'text-[#464555] hover:bg-[#F5F2FF] hover:text-[#1B1B24]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>

                  {!collapsed && item.badge && (
                    <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F2EFFF] px-1.5 text-[11px] font-medium text-[#3525CD]">
                      {item.badge}
                    </span>
                  )}

                  {/* Collapsed Hover Tooltip */}
                  {collapsed && (
                    <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md bg-[#302F39] px-2.5 py-1 text-[11px] font-medium text-[#F3EFFC] group-hover:block">
                      {item.label}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Profile Footer */}
        <div className="border-t border-[#E3E0F4] p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-[#F5F2FF]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3525CD] text-xs font-semibold text-white">
              MR
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[#1B1B24]">MRM Workspace</p>
                <p className="truncate text-xs text-[#464555]">RLS · Human Approval</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E3E0F4] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E0F4] text-[#464555] hover:bg-[#F5F2FF] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden text-xs text-[#464555] sm:inline">Workspace</span>
              <span className="hidden text-[#464555] sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-headline truncate text-base font-semibold text-[#1B1B24]">
                {currentTitle}
              </h1>
              <span className="ml-1 hidden items-center gap-1 rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-medium text-[#1E3A8A] md:inline-flex">
                <Mail className="h-3 w-3" />
                v1.1 Live
              </span>
            </div>
          </div>

          {/* Search & Utility Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="relative hidden w-64 md:block lg:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#464555]" />
              <input
                type="search"
                aria-label="Global search"
                placeholder="Search leads, domains, campaigns..."
                className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] py-1.5 pr-12 pl-9 text-xs text-[#1B1B24] placeholder:text-[#464555] focus:border-[#3525CD] focus:ring-1 focus:ring-[#3525CD] focus:outline-none"
              />
              <span className="font-mono absolute top-1/2 right-2 -translate-y-1/2 rounded border border-[#E3E0F4] bg-white px-1.5 py-0.5 text-[11px] text-[#464555]">
                ⌘K
              </span>
            </div>

            <button
              type="button"
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E0F4] bg-white text-[#464555] transition-colors hover:bg-[#F5F2FF] hover:text-[#1B1B24]"
            >
              <Bell className="h-4 w-4" />
              <span aria-hidden="true" className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#3525CD]" />
            </button>

            <Link
              href="/settings"
              aria-label="Workspace settings and help"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E0F4] bg-white text-[#464555] transition-colors hover:bg-[#F5F2FF] hover:text-[#1B1B24]"
            >
              <HelpCircle className="h-4 w-4" />
            </Link>

            <Link
              href="/settings"
              className="inline-flex items-center gap-2 rounded-full border border-[#E3E0F4] bg-white py-1 pr-2 pl-1 transition-colors hover:bg-[#F5F2FF]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3525CD] text-xs font-semibold text-white">
                MR
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-[#464555] sm:inline" />
            </Link>
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
