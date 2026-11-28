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
  BarChart3,
  Briefcase,
  Settings,
  AlertTriangle,
  LogOut,
  Search,
  Command,
} from 'lucide-react';
import { clearAuthSession, getStoredUser, User } from '@/lib/auth-api';
import { Button } from '@/components/ui/button';
import { CommandMenu } from '@/components/layout/command-menu';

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
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'MRM Services', href: '/services', icon: Briefcase },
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
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);

  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      setCurrentUser(user);
    }

    const handleStorage = () => {
      setCurrentUser(getStoredUser());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push('/login');
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Global ⌘K Command Menu Modal */}
      <CommandMenu open={commandMenuOpen} onOpenChange={setCommandMenuOpen} />

      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-card/60 backdrop-blur-sm flex flex-col justify-between hidden md:flex shrink-0">
        <div>
          {/* Logo / Brand */}
          <div className="h-16 flex items-center px-6 border-b border-border/80 gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-primary to-purple-600 flex items-center justify-center shadow-lg shadow-primary/20">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight text-foreground flex items-center gap-1.5">
                MRM Outreach <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full font-medium">AI</span>
              </div>
              <div className="text-[11px] text-muted-foreground font-mono">Enterprise B2B</div>
            </div>
          </div>

          {/* Quick Search / Command Menu Trigger Button */}
          <div className="px-3 pt-3">
            <button
              onClick={() => setCommandMenuOpen(true)}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-border/80 bg-background/80 hover:bg-accent/40 text-xs text-muted-foreground transition-colors group shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
                <span>Search or jump to...</span>
              </div>
              <div className="flex items-center gap-0.5 font-mono text-[10px] bg-muted px-1.5 py-0.5 rounded border border-border">
                <Command className="h-2.5 w-2.5" />
                <span>K</span>
              </div>
            </button>
          </div>

          {/* Navigation Items */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Card / Footer */}
        <div className="p-4 border-t border-border/80 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center font-bold text-xs uppercase text-secondary-foreground shrink-0 border border-border">
                {currentUser?.name ? currentUser.name.substring(0, 2) : 'AU'}
              </div>
              <div className="truncate text-xs">
                <div className="font-semibold text-foreground truncate">
                  {currentUser?.name || 'Authorized User'}
                </div>
                <div className="text-muted-foreground text-[10px] truncate">
                  {currentUser?.email || 'admin@mrminfotech.com'}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
              onClick={handleLogout}
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>

          <div className="text-[10px] text-center text-muted-foreground/60 border-t border-border/40 pt-2 font-mono">
            MRM Outreach AI v1.0.0 • Production Ready
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Session Expired Banner (Non-disruptive) */}
        {sessionExpired && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-between text-xs text-amber-600 dark:text-amber-400">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              <span>You are viewing in demo mode. Log in to synchronize outbound campaigns live with your database.</span>
            </div>
            <Link href="/login" className="font-semibold underline hover:text-amber-500 ml-4">
              Sign In
            </Link>
          </div>
        )}

        <main className="flex-1 p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
