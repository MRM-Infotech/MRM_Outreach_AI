'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  LayoutDashboard,
  Users,
  Kanban,
  Sparkles,
  Bot,
  PenTool,
  FileText,
  Send,
  BarChart3,
  ShieldBan,
  Briefcase,
  Settings,
  Plus,
  Upload,
  ArrowRight,
  ExternalLink,
  Command,
} from 'lucide-react';
import { globalQuickSearch, QuickSearchResult } from '@/lib/dashboard-api';
import { Badge } from '@/components/ui/badge';

interface CommandMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const NAVIGATION_ITEMS = [
  { label: 'Dashboard Overview', href: '/dashboard', icon: LayoutDashboard, category: 'Navigation' },
  { label: 'Leads Directory', href: '/leads', icon: Users, category: 'Navigation' },
  { label: 'Kanban Pipeline', href: '/pipeline', icon: Kanban, category: 'Navigation' },
  { label: 'AI Intelligence & Audits', href: '/analysis', icon: Sparkles, category: 'Navigation' },
  { label: 'AI Agent (Prompt Planner)', href: '/agent', icon: Bot, category: 'Navigation' },
  { label: 'Email Studio (3-Pane Workspace)', href: '/email-studio', icon: PenTool, category: 'Navigation' },
  { label: 'Email Templates', href: '/templates', icon: FileText, category: 'Navigation' },
  { label: 'Cold Campaigns', href: '/campaigns', icon: Send, category: 'Navigation' },
  { label: 'Analytics & Token Cost Hub', href: '/analytics', icon: BarChart3, category: 'Navigation' },
  { label: 'MRM Service Offerings', href: '/services', icon: Briefcase, category: 'Navigation' },
  { label: 'Suppression & Blocklist', href: '/suppressions', icon: ShieldBan, category: 'Navigation' },
  { label: 'Settings', href: '/settings', icon: Settings, category: 'Navigation' },
];

const QUICK_ACTIONS = [
  { label: 'Import Leads from CSV', href: '/leads?action=import', icon: Upload, category: 'Quick Action' },
  { label: 'Add Single Lead Manually', href: '/leads?action=new', icon: Plus, category: 'Quick Action' },
  { label: 'Create New Campaign', href: '/campaigns/new', icon: Send, category: 'Quick Action' },
  { label: 'Configure MRM Services', href: '/services', icon: Briefcase, category: 'Quick Action' },
];

export function CommandMenu({ open, onOpenChange }: CommandMenuProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<QuickSearchResult>({ leads: [], campaigns: [] });
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global Ctrl+K / Meta+K hotkey
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
      if (e.key === 'Escape' && open) {
        onOpenChange(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery('');
      setSearchResults({ leads: [], campaigns: [] });
      setSelectedIndex(0);
    }
  }, [open]);

  // Debounced live search
  useEffect(() => {
    if (!query.trim()) {
      setSearchResults({ leads: [], campaigns: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await globalQuickSearch(query);
        setSearchResults(res);
      } catch {
        setSearchResults({ leads: [], campaigns: [] });
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  // Build selectable items list
  const hasQuery = query.trim().length > 0;
  const filteredNav = NAVIGATION_ITEMS.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );
  const filteredActions = QUICK_ACTIONS.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase())
  );

  const flatItems: Array<{ id: string; type: string; title: string; subtitle?: string; href: string }> = [];

  if (hasQuery) {
    searchResults.leads.forEach((l) => {
      flatItems.push({
        id: `lead-${l.id}`,
        type: 'LEAD',
        title: l.businessName,
        subtitle: `${l.businessCategory || 'Lead'} • ${l.location || 'Unknown location'} • Status: ${l.status}`,
        href: `/leads?search=${encodeURIComponent(l.businessName)}`,
      });
    });
    searchResults.campaigns.forEach((c) => {
      flatItems.push({
        id: `campaign-${c.id}`,
        type: 'CAMPAIGN',
        title: c.name,
        subtitle: `Status: ${c.status} • Limit: ${c.dailyLimit}/day`,
        href: `/campaigns`,
      });
    });
  }

  filteredActions.forEach((a) => {
    flatItems.push({
      id: `action-${a.label}`,
      type: 'ACTION',
      title: a.label,
      href: a.href,
    });
  });

  filteredNav.forEach((n) => {
    flatItems.push({
      id: `nav-${n.label}`,
      type: 'NAV',
      title: n.label,
      href: n.href,
    });
  });

  const handleSelect = useCallback(
    (href: string) => {
      onOpenChange(false);
      router.push(href);
    },
    [router, onOpenChange]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (flatItems.length ? (prev + 1) % flatItems.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (flatItems.length ? (prev - 1 + flatItems.length) % flatItems.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatItems[selectedIndex]) {
        handleSelect(flatItems[selectedIndex].href);
      }
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/60 backdrop-blur-sm animate-in fade-in-0 duration-150"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="w-full max-w-xl mx-4 rounded-xl border border-border/80 bg-card shadow-2xl overflow-hidden flex flex-col text-card-foreground animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-border/80 gap-3 bg-muted/20">
          <Search className="h-5 w-5 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Type a command, search leads, or jump to any page..."
            className="w-full bg-transparent text-sm font-medium outline-none placeholder:text-muted-foreground placeholder:font-normal"
          />
          <div className="flex items-center gap-1 shrink-0 text-[11px] font-mono text-muted-foreground bg-background px-2 py-0.5 rounded border border-border">
            <span>ESC</span>
          </div>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2 divide-y divide-border/20 text-xs">
          {/* Live Search Results Section */}
          {hasQuery && (searchResults.leads.length > 0 || searchResults.campaigns.length > 0) && (
            <div className="py-2">
              <div className="px-3 py-1 font-semibold text-[10px] uppercase tracking-wider text-muted-foreground">
                Matching Prospects & Campaigns
              </div>
              {searchResults.leads.map((l) => {
                const itemIndex = flatItems.findIndex((i) => i.id === `lead-${l.id}`);
                const isSelected = selectedIndex === itemIndex;
                return (
                  <div
                    key={l.id}
                    onClick={() => handleSelect(`/leads?search=${encodeURIComponent(l.businessName)}`)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60 text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <Users className={`h-4 w-4 shrink-0 ${isSelected ? 'text-primary-foreground' : 'text-blue-500'}`} />
                      <div className="truncate">
                        <span className="font-semibold">{l.businessName}</span>
                        <span className={`ml-2 text-[11px] ${isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                          {l.businessCategory || 'Lead'} • {l.location || 'Unknown'}
                        </span>
                      </div>
                    </div>
                    <Badge variant="outline" className={`text-[10px] uppercase font-mono shrink-0 ml-2 ${isSelected ? 'border-primary-foreground/30 text-primary-foreground' : ''}`}>
                      {l.status}
                    </Badge>
                  </div>
                );
              })}

              {searchResults.campaigns.map((c) => {
                const itemIndex = flatItems.findIndex((i) => i.id === `campaign-${c.id}`);
                const isSelected = selectedIndex === itemIndex;
                return (
                  <div
                    key={c.id}
                    onClick={() => handleSelect('/campaigns')}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60 text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Send className={`h-4 w-4 shrink-0 ${isSelected ? 'text-primary-foreground' : 'text-purple-500'}`} />
                      <span className="font-semibold truncate">{c.name}</span>
                    </div>
                    <span className={`text-[11px] font-mono shrink-0 ${isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                      {c.dailyLimit}/day
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick Actions */}
          {filteredActions.length > 0 && (
            <div className="py-2">
              <div className="px-3 py-1 font-semibold text-[10px] uppercase tracking-wider text-muted-foreground">
                Quick Actions
              </div>
              {filteredActions.map((a) => {
                const itemIndex = flatItems.findIndex((i) => i.id === `action-${a.label}`);
                const isSelected = selectedIndex === itemIndex;
                const Icon = a.icon;
                return (
                  <div
                    key={a.label}
                    onClick={() => handleSelect(a.href)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60 text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-primary-foreground' : 'text-emerald-500'}`} />
                      <span className="font-medium">{a.label}</span>
                    </div>
                    <ArrowRight className="h-3 w-3 opacity-60" />
                  </div>
                );
              })}
            </div>
          )}

          {/* Navigation Items */}
          {filteredNav.length > 0 && (
            <div className="py-2">
              <div className="px-3 py-1 font-semibold text-[10px] uppercase tracking-wider text-muted-foreground">
                Jump To Page
              </div>
              {filteredNav.map((n) => {
                const itemIndex = flatItems.findIndex((i) => i.id === `nav-${n.label}`);
                const isSelected = selectedIndex === itemIndex;
                const Icon = n.icon;
                return (
                  <div
                    key={n.label}
                    onClick={() => handleSelect(n.href)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted/60 text-foreground'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-primary-foreground' : 'text-primary'}`} />
                      <span>{n.label}</span>
                    </div>
                    <span className={`text-[10px] font-mono ${isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                      {n.href}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {flatItems.length === 0 && !loading && (
            <div className="py-8 text-center text-muted-foreground">
              No matching leads, actions, or views found.
            </div>
          )}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2 border-t border-border/60 bg-muted/30 flex items-center justify-between text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>Use <kbd className="font-mono bg-background px-1 py-0.5 rounded border border-border">↑</kbd> <kbd className="font-mono bg-background px-1 py-0.5 rounded border border-border">↓</kbd> to navigate</span>
            <span><kbd className="font-mono bg-background px-1 py-0.5 rounded border border-border">ENTER</kbd> to select</span>
          </div>
          <div className="flex items-center gap-1 font-mono">
            <Command className="h-3 w-3" />
            <span>MRM OS</span>
          </div>
        </div>
      </div>
    </div>
  );
}
