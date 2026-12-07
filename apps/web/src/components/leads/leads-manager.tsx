'use client';

import React, { useState, useEffect, useTransition } from 'react';
import {
  Plus,
  Search,
  ExternalLink,
  Phone,
  Mail,
  Edit2,
  Trash2,
  Globe,
  Facebook,
  Loader2,
  UploadCloud,
  Download,
  CheckSquare,
  Square,
  ChevronRight,
  ChevronLeft,
  X,
  Filter,
  Sparkles,
  Bookmark,
  Columns,
  Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { computeIcpScore, toSafeHttpUrl } from '@/lib/utils';
import {
  getLeads,
  createLead,
  updateLead,
  deleteLead,
  bulkUpdateLeadStatus,
  bulkDeleteLeads,
  exportLeadsCsv,
  getLeadFilterOptions,
  Lead,
  LeadFormData,
} from '@/lib/leads-api';
import {
  getSavedViews,
  createSavedView,
  deleteSavedView,
  SavedView,
} from '@/lib/saved-views-api';
import { ImportCsvDialog } from '@/components/leads/import-csv-dialog';
import { LeadDetailSheet } from '@/components/leads/lead-detail-sheet';
import EmailStatusBadge from '@/components/leads/EmailStatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const STATUS_OPTIONS: Lead['status'][] = [
  'NEW',
  'QUALIFIED',
  'CONTACTED',
  'REPLIED',
  'CONVERTED',
  'NOT_INTERESTED',
];

export function LeadsManager() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [, startTransition] = useTransition();

  // Filters State
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [locationFilter, setLocationFilter] = useState('ALL');
  const [hasEmailFilter, setHasEmailFilter] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [hasWebsiteFilter, setHasWebsiteFilter] = useState<'ALL' | 'true' | 'false'>('ALL');

  // Saved Views State
  const [savedViews, setSavedViews] = useState<SavedView[]>([]);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [isSaveViewOpen, setIsSaveViewOpen] = useState(false);
  const [newViewName, setNewViewName] = useState('');

  // Column Visibility Customization
  const [visibleCols, setVisibleCols] = useState<{
    contacts: boolean;
    onlinePresence: boolean;
    categoryLocation: boolean;
    stage: boolean;
  }>({
    contacts: true,
    onlinePresence: true,
    categoryLocation: true,
    stage: true,
  });
  const [showColPicker, setShowColPicker] = useState(false);

  // Filter Options from Server
  const [filterOptions, setFilterOptions] = useState<{ categories: string[]; locations: string[] }>({
    categories: [],
    locations: [],
  });

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<Lead['status']>('QUALIFIED');
  const [isBulkOperating, setIsBulkOperating] = useState(false);

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [selectedLeadForSheet, setSelectedLeadForSheet] = useState<Lead | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState<LeadFormData>({
    businessName: '',
    businessEmail: '',
    website: '',
    facebookUrl: '',
    businessPhone: '',
    businessCategory: '',
    location: '',
    problem: '',
    status: 'NEW',
  });

  const fetchFilterOptions = async () => {
    try {
      const opts = await getLeadFilterOptions();
      setFilterOptions(opts);
    } catch {
      // Non-critical error
    }
  };

  const fetchSavedViews = async () => {
    try {
      const views = await getSavedViews('LEAD');
      setSavedViews(views);
    } catch {
      // Non-critical
    }
  };

  const fetchLeads = async () => {
    setIsLoading(true);
    try {
      const res = await getLeads({
        page,
        limit: 15,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        location: locationFilter !== 'ALL' ? locationFilter : undefined,
        hasEmail: hasEmailFilter !== 'ALL' ? hasEmailFilter : undefined,
        hasWebsite: hasWebsiteFilter !== 'ALL' ? hasWebsiteFilter : undefined,
      });
      setLeads(res.data);
      setTotalLeads(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch {
      toast.error('Failed to load prospects');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFilterOptions();
    fetchSavedViews();
  }, []);

  useEffect(() => {
    const handler = setTimeout(() => {
      startTransition(() => {
        fetchLeads();
      });
    }, 250);
    return () => clearTimeout(handler);
  }, [
    page,
    search,
    statusFilter,
    categoryFilter,
    locationFilter,
    hasEmailFilter,
    hasWebsiteFilter,
  ]);

  // Apply Saved View
  const handleApplyView = (view: SavedView | null) => {
    if (!view) {
      setActiveViewId(null);
      resetFilters();
      return;
    }

    setActiveViewId(view.id);
    const f = view.filters || {};
    setSearch(f.search || '');
    setStatusFilter(f.status || '');
    setCategoryFilter(f.category || 'ALL');
    setLocationFilter(f.location || 'ALL');
    setHasEmailFilter(f.hasEmail || 'ALL');
    setHasWebsiteFilter(f.hasWebsite || 'ALL');
    setPage(1);

    if (view.visibleColumns && Array.isArray(view.visibleColumns)) {
      setVisibleCols({
        contacts: view.visibleColumns.includes('contacts'),
        onlinePresence: view.visibleColumns.includes('onlinePresence'),
        categoryLocation: view.visibleColumns.includes('categoryLocation'),
        stage: view.visibleColumns.includes('stage'),
      });
    }
  };

  const handleSaveCurrentView = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newViewName.trim()) return;

    try {
      const activeColumns = Object.keys(visibleCols).filter(
        (k) => visibleCols[k as keyof typeof visibleCols]
      );
      const view = await createSavedView({
        name: newViewName.trim(),
        entityType: 'LEAD',
        filters: {
          search,
          status: statusFilter,
          category: categoryFilter,
          location: locationFilter,
          hasEmail: hasEmailFilter,
          hasWebsite: hasWebsiteFilter,
        },
        visibleColumns: activeColumns,
      });

      toast.success(`Saved view "${view.name}" created!`);
      setSavedViews((prev) => [view, ...prev]);
      setActiveViewId(view.id);
      setIsSaveViewOpen(false);
      setNewViewName('');
    } catch {
      toast.error('Failed to save view');
    }
  };

  const handleDeleteSavedView = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteSavedView(id);
      setSavedViews((prev) => prev.filter((v) => v.id !== id));
      if (activeViewId === id) {
        handleApplyView(null);
      }
      toast.success('Saved view removed');
    } catch {
      toast.error('Failed to delete saved view');
    }
  };

  // Bulk Select Toggle
  const handleSelectAll = () => {
    if (selectedIds.length === leads.length && leads.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(leads.map((l) => l.id));
    }
  };

  const handleToggleSelectRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedIds.includes(id)) {
      setSelectedIds((prev) => prev.filter((i) => i !== id));
    } else {
      setSelectedIds((prev) => [...prev, id]);
    }
  };

  // Bulk Actions
  const handleBulkMoveStage = async () => {
    if (selectedIds.length === 0) return;
    try {
      setIsBulkOperating(true);
      const res = await bulkUpdateLeadStatus(selectedIds, bulkStatus);
      toast.success(`Moved ${res.updatedCount} leads to ${bulkStatus}`);
      setSelectedIds([]);
      await fetchLeads();
    } catch {
      toast.error('Failed to update stage in bulk');
    } finally {
      setIsBulkOperating(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Delete ${selectedIds.length} selected leads?`)) return;

    try {
      setIsBulkOperating(true);
      const res = await bulkDeleteLeads(selectedIds);
      toast.success(`Removed ${res.deletedCount} leads`);
      setSelectedIds([]);
      await fetchLeads();
    } catch {
      toast.error('Failed to delete leads in bulk');
    } finally {
      setIsBulkOperating(false);
    }
  };

  const handleExportCsv = async (onlySelected = false) => {
    try {
      await exportLeadsCsv({
        leadIds: onlySelected ? selectedIds : undefined,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
        location: locationFilter !== 'ALL' ? locationFilter : undefined,
        hasEmail: hasEmailFilter !== 'ALL' ? hasEmailFilter : undefined,
        hasWebsite: hasWebsiteFilter !== 'ALL' ? hasWebsiteFilter : undefined,
      });
      toast.success('CSV Export downloaded successfully');
    } catch {
      toast.error('Failed to export CSV');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setCategoryFilter('ALL');
    setLocationFilter('ALL');
    setHasEmailFilter('ALL');
    setHasWebsiteFilter('ALL');
    setPage(1);
    setActiveViewId(null);
  };

  const hasActiveFilters =
    Boolean(search) ||
    Boolean(statusFilter) ||
    categoryFilter !== 'ALL' ||
    locationFilter !== 'ALL' ||
    hasEmailFilter !== 'ALL' ||
    hasWebsiteFilter !== 'ALL';

  // Lead CRUD
  const handleSaveLead = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingLead) {
        await updateLead(editingLead.id, formData);
        toast.success('Lead updated successfully');
      } else {
        await createLead(formData);
        toast.success('Lead created successfully');
      }
      setIsCreateOpen(false);
      setEditingLead(null);
      await fetchLeads();
      await fetchFilterOptions();
    } catch {
      toast.error('Failed to save lead');
    }
  };

  const handleDeleteLead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this lead?')) return;
    try {
      await deleteLead(id);
      toast.success('Lead deleted');
      await fetchLeads();
    } catch {
      toast.error('Failed to delete lead');
    }
  };

  const openCreateModal = (lead?: Lead) => {
    if (lead) {
      setEditingLead(lead);
      setFormData({
        businessName: lead.businessName,
        businessEmail: lead.businessEmail || '',
        website: lead.website || '',
        facebookUrl: lead.facebookUrl || '',
        businessPhone: lead.businessPhone || '',
        businessCategory: lead.businessCategory || '',
        location: lead.location || '',
        problem: lead.problem || '',
        status: lead.status,
      });
    } else {
      setEditingLead(null);
      setFormData({
        businessName: '',
        businessEmail: '',
        website: '',
        facebookUrl: '',
        businessPhone: '',
        businessCategory: '',
        location: '',
        problem: '',
        status: 'NEW',
      });
    }
    setIsCreateOpen(true);
  };

  return (
    <div className="space-y-4 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white">Leads & Prospects</h1>
            <Badge variant="outline" className="text-xs bg-neutral-900 border-neutral-800 text-neutral-300">
              {totalLeads} total
            </Badge>
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            B2B prospect database with saved views, column customization, and instant CSV export.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Columns Toggle Popover Button */}
          <div className="relative">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowColPicker(!showColPicker)}
              className="h-8 text-xs border-neutral-800 bg-neutral-900 text-neutral-300 hover:bg-neutral-800"
            >
              <Columns className="mr-1.5 h-3.5 w-3.5 text-neutral-400" /> Columns
            </Button>
            {showColPicker && (
              <div className="absolute right-0 top-10 z-30 w-48 rounded-lg border border-border bg-card p-2 shadow-xl space-y-1 text-xs">
                <div className="px-2 py-1 font-semibold text-[10px] uppercase text-muted-foreground">
                  Toggle Columns
                </div>
                <label className="flex items-center gap-2 px-2 py-1.5 hover:bg-muted rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visibleCols.contacts}
                    onChange={(e) => setVisibleCols({ ...visibleCols, contacts: e.target.checked })}
                    className="rounded border-border text-primary"
                  />
                  <span>Contact Info</span>
                </label>
                <label className="flex items-center gap-2 px-2 py-1.5 hover:bg-muted rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visibleCols.onlinePresence}
                    onChange={(e) => setVisibleCols({ ...visibleCols, onlinePresence: e.target.checked })}
                    className="rounded border-border text-primary"
                  />
                  <span>Online Presence</span>
                </label>
                <label className="flex items-center gap-2 px-2 py-1.5 hover:bg-muted rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visibleCols.categoryLocation}
                    onChange={(e) => setVisibleCols({ ...visibleCols, categoryLocation: e.target.checked })}
                    className="rounded border-border text-primary"
                  />
                  <span>Category & Location</span>
                </label>
                <label className="flex items-center gap-2 px-2 py-1.5 hover:bg-muted rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={visibleCols.stage}
                    onChange={(e) => setVisibleCols({ ...visibleCols, stage: e.target.checked })}
                    className="rounded border-border text-primary"
                  />
                  <span>Pipeline Stage</span>
                </label>
              </div>
            )}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => handleExportCsv(false)}
            className="h-8 text-xs border-emerald-800/60 bg-emerald-950/20 text-emerald-300 hover:bg-emerald-900/40"
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsImportOpen(true)}
            className="h-8 text-xs border-neutral-800 bg-neutral-900 text-neutral-200 hover:bg-neutral-800"
          >
            <UploadCloud className="mr-1.5 h-3.5 w-3.5 text-blue-400" /> Import CSV
          </Button>

          <Button
            size="sm"
            onClick={() => openCreateModal()}
            className="btn-lime h-8 text-xs font-semibold"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Lead
          </Button>
        </div>
      </div>

      {/* Twenty-style Saved Views Tabs Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-2 overflow-x-auto text-xs">
        <div className="flex items-center gap-1.5 flex-nowrap">
          <button
            onClick={() => handleApplyView(null)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeViewId === null
                ? 'bg-primary/20 text-primary font-semibold border border-primary/30'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
            }`}
          >
            All Leads
          </button>

          {savedViews.map((v) => {
            const isActive = activeViewId === v.id;
            return (
              <div
                key={v.id}
                onClick={() => handleApplyView(v)}
                className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-primary/20 text-primary font-semibold border border-primary/30'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground border border-transparent'
                }`}
              >
                <span>{v.name}</span>
                <span
                  onClick={(e) => handleDeleteSavedView(v.id, e)}
                  className="opacity-0 group-hover:opacity-100 hover:text-destructive p-0.5 rounded transition-opacity"
                  title="Delete View"
                >
                  <X className="h-3 w-3" />
                </span>
              </div>
            );
          })}
        </div>

        {hasActiveFilters && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setIsSaveViewOpen(true)}
            className="h-7 text-xs text-primary hover:bg-primary/10 gap-1.5 shrink-0"
          >
            <Bookmark className="h-3 w-3" /> Save Current View
          </Button>
        )}
      </div>

      {/* Advanced Multi-Filter Bar */}
      <Card className="glass-card border-white/10 p-3.5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-neutral-500" />
            <Input
              placeholder="Search business, email, phone..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="h-8 pl-8 text-xs bg-neutral-950 border-neutral-800 text-white"
            />
          </div>

          {/* Status Dropdown */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 rounded bg-neutral-950 border border-neutral-800 text-xs text-neutral-300"
          >
            <option value="">All Stages</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>

          {/* Category Dropdown */}
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 rounded bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 truncate"
          >
            <option value="ALL">All Categories / Niches</option>
            {filterOptions.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Location Dropdown */}
          <select
            value={locationFilter}
            onChange={(e) => {
              setLocationFilter(e.target.value);
              setPage(1);
            }}
            className="h-8 px-2.5 rounded bg-neutral-950 border border-neutral-800 text-xs text-neutral-300 truncate"
          >
            <option value="ALL">All Locations</option>
            {filterOptions.locations.map((loc) => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
        </div>

        {/* Quick Toggles Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-neutral-800/80 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-neutral-500 mr-1 flex items-center gap-1">
              <Filter className="h-3 w-3" /> Filters:
            </span>

            {/* Email Availability Pills */}
            <button
              onClick={() => {
                setHasEmailFilter(hasEmailFilter === 'true' ? 'ALL' : 'true');
                setPage(1);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                hasEmailFilter === 'true'
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
              }`}
            >
              Has Email
            </button>
            <button
              onClick={() => {
                setHasEmailFilter(hasEmailFilter === 'false' ? 'ALL' : 'false');
                setPage(1);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                hasEmailFilter === 'false'
                  ? 'bg-amber-600/20 text-amber-400 border border-amber-500/30'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
              }`}
            >
              No Email
            </button>

            {/* Website Availability Pills */}
            <button
              onClick={() => {
                setHasWebsiteFilter(hasWebsiteFilter === 'true' ? 'ALL' : 'true');
                setPage(1);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                hasWebsiteFilter === 'true'
                  ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
              }`}
            >
              Has Website
            </button>
            <button
              onClick={() => {
                setHasWebsiteFilter(hasWebsiteFilter === 'false' ? 'ALL' : 'false');
                setPage(1);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                hasWebsiteFilter === 'false'
                  ? 'bg-purple-600/20 text-purple-400 border border-purple-500/30'
                  : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
              }`}
            >
              No Website
            </button>
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="text-[11px] text-neutral-400 hover:text-rose-400 flex items-center gap-1 transition-colors"
            >
              <X className="h-3 w-3" /> Reset Filters
            </button>
          )}
        </div>
      </Card>

      {/* Main Table */}
      <Card className="glass-card border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-neutral-950/60 border-b border-neutral-800">
              <TableRow className="hover:bg-transparent border-none">
                <TableHead className="w-10 px-3">
                  <button
                    onClick={handleSelectAll}
                    className="text-neutral-400 hover:text-white flex items-center"
                  >
                    {selectedIds.length === leads.length && leads.length > 0 ? (
                      <CheckSquare className="h-4 w-4 text-blue-500" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                </TableHead>
                <TableHead className="text-neutral-400 text-xs font-semibold">Business Name</TableHead>
                <TableHead className="text-neutral-400 text-xs font-semibold">ICP</TableHead>
                {visibleCols.contacts && <TableHead className="text-neutral-400 text-xs font-semibold">Contact Info</TableHead>}
                {visibleCols.onlinePresence && <TableHead className="text-neutral-400 text-xs font-semibold">Online Presence</TableHead>}
                {visibleCols.categoryLocation && <TableHead className="text-neutral-400 text-xs font-semibold">Category & Location</TableHead>}
                {visibleCols.stage && <TableHead className="text-neutral-400 text-xs font-semibold">Stage</TableHead>}
                <TableHead className="text-neutral-400 text-xs font-semibold text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-neutral-800/60">
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center text-xs text-neutral-500">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-blue-500" />
                    Loading prospect database...
                  </TableCell>
                </TableRow>
              ) : leads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center text-xs text-neutral-500">
                    No leads found matching your filters.
                  </TableCell>
                </TableRow>
              ) : (
                leads.map((lead) => {
                  const isSelected = selectedIds.includes(lead.id);
                  const icp = computeIcpScore(lead);
                  const safeWebUrl = toSafeHttpUrl(lead.website);
                  const safeFbUrl = toSafeHttpUrl(lead.facebookUrl);
                  return (
                    <TableRow
                      key={lead.id}
                      onClick={() => {
                        setSelectedLeadForSheet(lead);
                        setIsSheetOpen(true);
                      }}
                      className={`cursor-pointer transition-colors text-xs ${
                        isSelected
                          ? 'bg-blue-950/20 hover:bg-blue-950/30'
                          : 'hover:bg-neutral-800/40'
                      }`}
                    >
                      {/* Checkbox */}
                      <TableCell className="px-3" onClick={(e) => handleToggleSelectRow(lead.id, e)}>
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-blue-500" />
                        ) : (
                          <Square className="h-4 w-4 text-neutral-500" />
                        )}
                      </TableCell>

                      {/* Business Name */}
                      <TableCell className="font-medium text-white">
                        <div className="font-semibold">{lead.businessName}</div>
                        {lead.problem && (
                          <p className="text-[11px] text-neutral-400 truncate max-w-xs mt-0.5">
                            {lead.problem}
                          </p>
                        )}
                      </TableCell>

                      {/* ICP Score */}
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`text-[10px] font-mono ${
                            icp.tier === 'High'
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                              : icp.tier === 'Medium'
                              ? 'border-blue-500/40 bg-blue-500/10 text-blue-400'
                              : 'border-neutral-700 bg-neutral-900 text-neutral-400'
                          }`}
                        >
                          {icp.tier} {icp.score}
                        </Badge>
                      </TableCell>

                      {/* Contact Info */}
                      {visibleCols.contacts && (
                        <TableCell>
                          <div className="space-y-0.5">
                            {lead.businessEmail ? (
                              <div className="space-y-1">
                                <a
                                  href={`mailto:${lead.businessEmail}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-blue-400 hover:underline flex items-center gap-1 truncate max-w-[170px]"
                                >
                                  <Mail className="h-3 w-3 shrink-0" /> {lead.businessEmail}
                                </a>
                                <EmailStatusBadge
                                  status={lead.emailStatus}
                                  reasonCode={lead.emailReasonCode}
                                  suggestion={lead.emailSuggestion}
                                  hasEmail={true}
                                />
                              </div>
                            ) : (
                              <EmailStatusBadge status={null} hasEmail={false} />
                            )}
                            {lead.businessPhone && (
                              <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                                <Phone className="h-3 w-3 shrink-0" /> {lead.businessPhone}
                              </div>
                            )}
                          </div>
                        </TableCell>
                      )}

                      {/* Online Presence */}
                      {visibleCols.onlinePresence && (
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {safeWebUrl ? (
                              <a
                                href={safeWebUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-blue-400 hover:underline flex items-center gap-1"
                              >
                                <Globe className="h-3 w-3" /> Web
                              </a>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-amber-400 border-amber-900/40 bg-amber-950/20 py-0">
                                No Web
                              </Badge>
                            )}
                            {safeFbUrl && (
                              <a
                                href={safeFbUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-blue-400 hover:underline flex items-center gap-1"
                              >
                                <Facebook className="h-3 w-3" /> FB
                              </a>
                            )}
                          </div>
                        </TableCell>
                      )}

                      {/* Category & Location */}
                      {visibleCols.categoryLocation && (
                        <TableCell>
                          <div className="space-y-0.5">
                            <div className="text-neutral-300 font-medium truncate max-w-[140px]">
                              {lead.businessCategory || 'General'}
                            </div>
                            <div className="text-[11px] text-neutral-500 truncate max-w-[140px]">
                              {lead.location || 'Remote'}
                            </div>
                          </div>
                        </TableCell>
                      )}

                      {/* Stage */}
                      {visibleCols.stage && (
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`text-[10px] uppercase font-mono py-0.5 ${
                              lead.status === 'CONVERTED'
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                                : lead.status === 'QUALIFIED'
                                ? 'border-blue-500/40 bg-blue-500/10 text-blue-400'
                                : lead.status === 'CONTACTED'
                                ? 'border-purple-500/40 bg-purple-500/10 text-purple-400'
                                : 'border-neutral-800 bg-neutral-900 text-neutral-400'
                            }`}
                          >
                            {lead.status}
                          </Badge>
                        </TableCell>
                      )}

                      {/* Actions */}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-neutral-400 hover:text-white"
                            onClick={(e) => {
                              e.stopPropagation();
                              openCreateModal(lead);
                            }}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-neutral-400 hover:text-rose-400"
                            onClick={(e) => handleDeleteLead(lead.id, e)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-800 text-xs text-neutral-400">
          <div>
            Showing {(page - 1) * 15 + 1} to {Math.min(page * 15, totalLeads)} of {totalLeads} prospects
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 px-2 border-neutral-800 bg-neutral-950 text-neutral-300"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </Button>
            <span className="font-mono text-neutral-300">
              {page} / {totalPages || 1}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="h-7 px-2 border-neutral-800 bg-neutral-950 text-neutral-300"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Floating Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 bg-neutral-900 border border-neutral-700/80 rounded-xl px-4 py-2.5 shadow-2xl animate-in slide-in-from-bottom-5">
          <span className="text-xs font-semibold text-white">
            {selectedIds.length} lead{selectedIds.length > 1 ? 's' : ''} selected
          </span>
          <div className="h-4 w-px bg-neutral-700" />
          <div className="flex items-center gap-2">
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as any)}
              className="h-7 px-2 rounded bg-neutral-950 border border-neutral-700 text-xs text-white"
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>Move to {st}</option>
              ))}
            </select>
            <Button
              size="sm"
              onClick={handleBulkMoveStage}
              disabled={isBulkOperating}
              className="h-7 text-xs bg-blue-600 hover:bg-blue-500 text-white"
            >
              Apply Stage
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleExportCsv(true)}
              className="h-7 text-xs border-emerald-800 text-emerald-400 bg-emerald-950/40"
            >
              Export Selected
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleBulkDelete}
              disabled={isBulkOperating}
              className="h-7 text-xs text-rose-400 hover:bg-rose-950/40 hover:text-rose-300"
            >
              Delete
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
              className="h-7 text-xs text-neutral-400 hover:text-white"
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Save View Dialog */}
      <Dialog open={isSaveViewOpen} onOpenChange={setIsSaveViewOpen}>
        <DialogHeader>
          <DialogTitle>Save Current Lead View</DialogTitle>
          <DialogDescription className="text-xs">
            Save your active search filters and column configurations as a quick-access tab.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSaveCurrentView} className="space-y-4 text-xs">
          <div>
            <Label className="text-xs font-medium">View Name</Label>
            <Input
              required
              placeholder="e.g. Austin Contractors - No Website"
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              className="mt-1"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setIsSaveViewOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save View
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Create / Edit Modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogHeader>
          <DialogTitle>{editingLead ? 'Edit Prospect' : 'Add New Prospect'}</DialogTitle>
          <DialogDescription className="text-xs">
            Enter business details. AI will automatically normalize email and domain for duplicate detection.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSaveLead} className="space-y-3 text-xs">
          <div>
            <Label className="text-xs">Business Name *</Label>
            <Input
              required
              value={formData.businessName}
              onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Business Email</Label>
              <Input
                type="email"
                value={formData.businessEmail}
                onChange={(e) => setFormData({ ...formData, businessEmail: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Business Phone</Label>
              <Input
                value={formData.businessPhone}
                onChange={(e) => setFormData({ ...formData, businessPhone: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Website URL</Label>
              <Input
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Facebook URL</Label>
              <Input
                value={formData.facebookUrl}
                onChange={(e) => setFormData({ ...formData, facebookUrl: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Category / Niche</Label>
              <Input
                value={formData.businessCategory}
                onChange={(e) => setFormData({ ...formData, businessCategory: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Location</Label>
              <Input
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Identified Problem / Gap</Label>
            <Textarea
              rows={2}
              value={formData.problem}
              onChange={(e) => setFormData({ ...formData, problem: e.target.value })}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save Lead
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* CSV Import Dialog */}
      <ImportCsvDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onSuccess={() => {
          fetchLeads();
          fetchFilterOptions();
        }}
      />

      {/* Lead Detail Sheet */}
      {selectedLeadForSheet && (
        <LeadDetailSheet
          lead={selectedLeadForSheet}
          open={isSheetOpen}
          onOpenChange={(open) => {
            setIsSheetOpen(open);
            if (!open) setSelectedLeadForSheet(null);
          }}
          onLeadUpdated={() => {
            fetchLeads();
            fetchFilterOptions();
          }}
        />
      )}
    </div>
  );
}
