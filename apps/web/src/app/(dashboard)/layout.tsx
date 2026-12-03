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
  Globe,
  Bot,
  Menu,
  X,
} from 'lucide-react';
import {
  getMe,
  getStoredOrg,
  getStoredUser,
  logoutUser,
  Organization,
  saveAuthSession,
  User,
} from '@/lib/auth-api';
import { Button } from '@/components/ui/button';
import { CommandMenu } from '@/components/layout/command-menu';
import { SiteFooter } from '@/components/layout/site-footer';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Leads', href: '/leads', icon: Users },
  { label: 'Lead Scraper & Import', href: '/imports', icon: Globe },
  { label: 'Pipeline', href: '/pipeline', icon: Kanban },
  { label: 'AI Analysis', href: '/analysis', icon: Sparkles },
  { label: 'AI Agent', href: '/agent', icon: Bot },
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
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const cachedUser = getStoredUser();
    const cachedOrg = getStoredOrg();
    if (cachedUser) setCurrentUser(cachedUser);
    if (cachedOrg) setCurrentOrg(cachedOrg);

    let active = true;
    getMe()
      .then((profile) => {
        if (!active) return;
        const userObj = { id: profile.id, name: profile.name, email: profile.email };
        setCurrentUser(userObj);
        if (profile.organization) {
          setCurrentOrg(profile.organization);
          saveAuthSession({ user: userObj, organization: profile.organization });
        }
        setSessionExpired(false);
      })
      .catch(() => {
        if (active) {
          setSessionExpired(true);
        }
      });

    const handleSessionExpired = () => setSessionExpired(true);
    window.addEventListener('mrm:session-expired', handleSessionExpired);

    return () => {
      active = false;
      window.removeEventListener('mrm:session-expired', handleSessionExpired);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const handleLogout = async () => {
    await logoutUser();
    router.push('/login');
  };

  const renderSidebarContent = () => (
    <>
      <div>
        {/* Clickable Logo / Brand */}
        <Link
          href="/"
          className="h-16 flex items-center px-6 border-b border-border/80 gap-3 hover:bg-accent/30 transition-colors"
        >
          <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-primary to-purple-600 flex items-center justify-center shadow-lg shadow-primary/20 shrink-0">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm tracking-tight text-foreground flex items-center gap-1.5 truncate">
              MRM Outreach{' '}
              <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded-full font-medium">
                AI
              </span>
            </div>
            <div className="text-[11px] text-muted-foreground truncate">
              {currentOrg?.name || 'Outreach Workspace'}
            </div>
          </div>
        </Link>

        {/* Quick Search / Command Menu Trigger Button */}
        <div className="px-3 pt-3">
          <button
            type="button"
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
        <nav aria-label="Workspace navigation" className="p-3 space-y-1">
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
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* User Card */}
      <div className="p-4 border-t border-border/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center font-bold text-xs uppercase text-secondary-foreground shrink-0 border border-border">
              {currentUser?.name ? currentUser.name.substring(0, 2) : 'U'}
            </div>
            <div className="truncate text-xs">
              <div className="font-semibold text-foreground truncate">
                {currentUser?.name || 'Workspace Member'}
              </div>
              <div className="text-muted-foreground text-[10px] truncate">
                {currentUser?.email || 'Sign in required'}
              </div>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-background">
      {/* Global ⌘K Command Menu Modal */}
      <CommandMenu open={commandMenuOpen} onOpenChange={setCommandMenuOpen} />

      {/* Desktop Sidebar */}
      <aside className="w-64 border-r border-border bg-card/60 backdrop-blur-sm hidden md:flex md:flex-col md:justify-between shrink-0">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col justify-between border-r border-border bg-card shadow-2xl overflow-y-auto">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="flex h-14 items-center justify-between border-b border-border bg-card/80 px-4 md:hidden">
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <Link href="/" className="flex items-center gap-2 font-bold text-sm">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>MRM Outreach AI</span>
            </Link>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setCommandMenuOpen(true)}
            aria-label="Search workspace"
          >
            <Search className="h-4 w-4" />
          </Button>
        </header>

        {/* Session Expired Banner */}
        {sessionExpired && (
          <div
            role="status"
            className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-600 dark:text-amber-400"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Your session has expired or you are not signed in. Please sign in to continue.</span>
            </div>
            <Link href="/login" className="font-semibold underline hover:text-amber-500">
              Sign In
            </Link>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full min-w-0">
          {children}
        </main>

        <SiteFooter />
      </div>
    </div>
  );
}
