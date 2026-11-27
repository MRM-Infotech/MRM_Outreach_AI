'use client';

import React, { useEffect, useState } from 'react';
import {
  getSuppressions,
  addSuppression,
  addBulkSuppressions,
  deleteSuppression,
  SuppressionEntry,
  SuppressionsStats,
} from '@/lib/suppressions-api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  ShieldAlert,
  Search,
  Plus,
  Trash2,
  UploadCloud,
  Loader2,
  X,
  MailCheck,
  AlertTriangle,
  Ban,
  Globe,
} from 'lucide-react';
import { toast } from 'sonner';

export function SuppressionsManager() {
  const [entries, setEntries] = useState<SuppressionEntry[]>([]);
  const [stats, setStats] = useState<SuppressionsStats>({
    total: 0,
    unsubscribed: 0,
    bounced: 0,
    complaints: 0,
    domains: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [reasonFilter, setReasonFilter] = useState('ALL');

  // Single Add Modal
  const [isSingleOpen, setIsSingleOpen] = useState(false);
  const [singleEmail, setSingleEmail] = useState('');
  const [singleReason, setSingleReason] = useState<any>('MANUAL');
  const [singleNotes, setSingleNotes] = useState('');
  const [isAddingSingle, setIsAddingSingle] = useState(false);

  // Bulk Add Modal
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkReason, setBulkReason] = useState<any>('MANUAL');
  const [isAddingBulk, setIsAddingBulk] = useState(false);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const res = await getSuppressions(searchQuery, reasonFilter);
      setEntries(res.entries);
      setStats(res.stats);
    } catch {
      toast.error('Failed to load suppressions');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [reasonFilter]);

  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleEmail.trim()) return;

    try {
      setIsAddingSingle(true);
      await addSuppression({
        email: singleEmail.trim(),
        reason: singleReason,
        notes: singleNotes.trim() || undefined,
      });
      toast.success('Suppression entry added');
      setIsSingleOpen(false);
      setSingleEmail('');
      setSingleNotes('');
      await loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to add suppression');
    } finally {
      setIsAddingSingle(false);
    }
  };

  const handleAddBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (list.length === 0) {
      toast.error('Please enter at least one email or @domain.com');
      return;
    }

    try {
      setIsAddingBulk(true);
      const res = await addBulkSuppressions({
        entries: list,
        reason: bulkReason,
      });
      toast.success(`Added ${res.addedCount} new entries (${res.skippedCount} skipped/duplicates)`);
      setIsBulkOpen(false);
      setBulkText('');
      await loadData();
    } catch {
      toast.error('Failed to process bulk suppressions');
    } finally {
      setIsAddingBulk(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this email/domain from suppression list?')) return;
    try {
      await deleteSuppression(id);
      toast.success('Suppression entry removed');
      await loadData();
    } catch {
      toast.error('Failed to remove entry');
    }
  };

  const getReasonBadge = (reason: string) => {
    switch (reason) {
      case 'UNSUBSCRIBED':
        return (
          <Badge className="bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px]">
            Unsubscribed
          </Badge>
        );
      case 'HARD_BOUNCE':
        return (
          <Badge className="bg-rose-500/10 text-rose-400 border border-rose-500/30 text-[10px]">
            Bounced
          </Badge>
        );
      case 'COMPLAINT':
        return (
          <Badge className="bg-red-500/10 text-red-400 border border-red-500/30 text-[10px]">
            Complaint
          </Badge>
        );
      default:
        return (
          <Badge className="bg-neutral-800 text-neutral-300 border border-neutral-700 text-[10px]">
            Manual Block
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600/20 text-rose-400 border border-rose-500/30">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Suppression & Compliance</h1>
          </div>
          <p className="text-sm text-neutral-400 mt-1">
            CAN-SPAM compliant suppression list. Wildcard domains (@domain.com) and automatic opt-outs are strictly blocked before sending.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsBulkOpen(true)}
            className="border-neutral-800 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 text-xs"
          >
            <UploadCloud className="mr-1.5 h-3.5 w-3.5 text-blue-400" />
            Bulk Import
          </Button>
          <Button
            size="sm"
            onClick={() => setIsSingleOpen(true)}
            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Entry
          </Button>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-neutral-800 bg-neutral-900/80 p-4 relative overflow-hidden">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Total Blocked</span>
            <Ban className="h-4 w-4 text-neutral-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-white">{stats.total}</div>
          <div className="text-[11px] text-neutral-500 mt-1">Protected from sending</div>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/80 p-4 relative overflow-hidden">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Unsubscribed</span>
            <MailCheck className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-400">{stats.unsubscribed}</div>
          <div className="text-[11px] text-neutral-500 mt-1">One-click opt-outs</div>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/80 p-4 relative overflow-hidden">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Bounced</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-400">{stats.bounced}</div>
          <div className="text-[11px] text-neutral-500 mt-1">Hard delivery failures</div>
        </Card>

        <Card className="border-neutral-800 bg-neutral-900/80 p-4 relative overflow-hidden">
          <div className="flex items-center justify-between text-neutral-400 text-xs font-medium">
            <span>Blocked Domains</span>
            <Globe className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-400">{stats.domains}</div>
          <div className="text-[11px] text-neutral-500 mt-1">@domain.com wildcards</div>
        </Card>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-500" />
          <Input
            placeholder="Search suppressed emails or domains..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadData()}
            className="pl-9 bg-neutral-900 border-neutral-800 text-neutral-100 placeholder:text-neutral-500 text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          {['ALL', 'UNSUBSCRIBED', 'HARD_BOUNCE', 'COMPLAINT', 'MANUAL'].map((r) => (
            <button
              key={r}
              onClick={() => setReasonFilter(r)}
              className={`px-2.5 py-1 text-xs rounded-md font-medium transition-colors ${
                reasonFilter === r
                  ? 'bg-rose-600/20 text-rose-400 border border-rose-500/30'
                  : 'text-neutral-400 hover:bg-neutral-900 hover:text-neutral-200'
              }`}
            >
              {r.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Suppressions Table */}
      <Card className="border-neutral-800 bg-neutral-900/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-300">
            <thead className="bg-neutral-950/60 uppercase text-neutral-400 border-b border-neutral-800 text-[11px]">
              <tr>
                <th className="px-4 py-3 font-semibold">Email / Domain</th>
                <th className="px-4 py-3 font-semibold">Reason</th>
                <th className="px-4 py-3 font-semibold">Source & Notes</th>
                <th className="px-4 py-3 font-semibold">Date Added</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-neutral-500">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-rose-400 mb-2" />
                    Loading suppression records...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-neutral-500">
                    No suppressed addresses found.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => {
                  const isWildcard = entry.email.startsWith('@');
                  return (
                    <tr key={entry.id} className="hover:bg-neutral-800/40 transition-colors">
                      <td className="px-4 py-3 font-mono font-medium text-white flex items-center gap-2">
                        {entry.email}
                        {isWildcard && (
                          <Badge className="bg-indigo-950 text-indigo-300 border border-indigo-800 text-[9px] py-0 px-1.5">
                            Wildcard
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">{getReasonBadge(entry.reason)}</td>
                      <td className="px-4 py-3 text-neutral-400 max-w-xs truncate">
                        {entry.details || entry.source || 'Manual entry'}
                      </td>
                      <td className="px-4 py-3 text-neutral-500">
                        {new Date(entry.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(entry.id)}
                          className="h-7 w-7 text-neutral-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add Single Modal */}
      {isSingleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Add to Suppression List</h3>
              <button onClick={() => setIsSingleOpen(false)} className="text-neutral-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddSingle} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">
                  Email or Wildcard Domain
                </label>
                <Input
                  placeholder="e.g. user@company.com or @competitor.com"
                  value={singleEmail}
                  onChange={(e) => setSingleEmail(e.target.value)}
                  className="bg-neutral-950 border-neutral-800 text-xs text-white"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">Suppression Reason</label>
                <select
                  value={singleReason}
                  onChange={(e) => setSingleReason(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md bg-neutral-950 border border-neutral-800 text-xs text-white"
                >
                  <option value="MANUAL">Manual Block</option>
                  <option value="UNSUBSCRIBED">Unsubscribed</option>
                  <option value="HARD_BOUNCE">Hard Bounce</option>
                  <option value="COMPLAINT">Complaint</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">Notes (Optional)</label>
                <Input
                  placeholder="Reason or ticket reference..."
                  value={singleNotes}
                  onChange={(e) => setSingleNotes(e.target.value)}
                  className="bg-neutral-950 border-neutral-800 text-xs text-white"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsSingleOpen(false)}
                  className="text-xs text-neutral-400"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isAddingSingle}
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                >
                  {isAddingSingle ? 'Adding...' : 'Add Suppression'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Add Modal */}
      {isBulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Bulk Suppress Emails & Domains</h3>
              <button onClick={() => setIsBulkOpen(false)} className="text-neutral-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddBulk} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">
                  Enter addresses (One per line)
                </label>
                <Textarea
                  placeholder={`ceo@spamdomain.com\n@competitor-firm.com\nunsubscribe@client.org`}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  rows={8}
                  className="bg-neutral-950 border-neutral-800 text-xs text-white font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-neutral-300">Reason</label>
                <select
                  value={bulkReason}
                  onChange={(e) => setBulkReason(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md bg-neutral-950 border border-neutral-800 text-xs text-white"
                >
                  <option value="MANUAL">Manual Block</option>
                  <option value="UNSUBSCRIBED">Unsubscribed</option>
                  <option value="HARD_BOUNCE">Hard Bounce</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsBulkOpen(false)}
                  className="text-xs text-neutral-400"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isAddingBulk}
                  className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium"
                >
                  {isAddingBulk ? 'Importing...' : 'Bulk Import'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
