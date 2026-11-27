'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Kanban,
  Sparkles,
  PenTool,
  FileText,
  ShieldBan,
  Send,
  Settings,
  AlertTriangle,
  LogOut,
} from 'lucide-react';
import { clearAuthSession, getStoredUser, User } from '@/lib/auth-api';
import { Button } from '@/components/ui/button';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Leads', href: '/leads', icon: Users },
  { label: 'Pipeline', href: '/pipeline', icon: Kanban },
  { label: 'AI Analysis', href: '/analysis', icon: Sparkles },
  { label: 'Email Studio', href: '/email-studio', icon: PenTool },
  { label: 'Templates', href: '/templates', icon: FileText },
  { label: 'Campaigns', href: '/campaigns', icon: Send },
  { label: 'Suppressions', href: '/suppressions', icon: ShieldBan },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    setCurrentUser(getStoredUser());

    const handleSessionExpired = () => {
      setSessionExpired(true);
    };

    window.addEventListener('mrm:session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('mrm:session-expired', handleSessionExpired);
    };
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push('/login');
  };

  return (
    <div className="flex min-h-screen bg-neutral-950 text-neutral-100">
      {/* Sidebar */}
      <aside className="w-64 border-r border-neutral-800 bg-neutral-900/60 p-4 flex flex-col justify-between shrink-0">
        <div>
          {/* Logo & Brand */}
          <div className="flex items-center gap-2.5 px-3 py-2 mb-6">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/20 text-blue-500 border border-blue-500/30">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white leading-none">MRM Outreach AI</div>
              <div className="text-[10px] text-neutral-400 mt-0.5">Cold Email Automation</div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/dashboard'
                  ? pathname === '/dashboard' || pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600/10 text-blue-400 border border-blue-500/20'
                      : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-100'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-blue-400' : 'text-neutral-400'}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Profile & Logout */}
        <div className="border-t border-neutral-800 pt-3">
          <div className="flex items-center justify-between px-2 py-1.5">
            <div className="min-w-0 pr-2">
              <p className="text-xs font-medium text-neutral-200 truncate">
                {currentUser?.name || 'Mahin (Admin)'}
              </p>
              <p className="text-[11px] text-neutral-500 truncate">
                {currentUser?.email || 'admin@mrminfotech.com'}
              </p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-md text-neutral-400 hover:text-red-400 hover:bg-neutral-800 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Pane */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Non-Disruptive Session Expired Banner */}
        {sessionExpired && (
          <div className="bg-amber-950/80 border-b border-amber-800/80 px-4 py-2.5 flex items-center justify-between text-amber-200 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>Your session has expired. You can continue browsing, but save actions may require re-authentication.</span>
            </div>
            <Link href="/login">
              <Button size="sm" variant="outline" className="h-7 text-xs border-amber-700 bg-amber-900/60 text-amber-100 hover:bg-amber-900">
                Sign In Again
              </Button>
            </Link>
          </div>
        )}

        {/* Page Content Container */}
        <div className="p-8 max-w-7xl w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
