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
} from 'lucide-react';
import { toast } from 'sonner';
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
import { ImportCsvDialog } from '@/components/leads/import-csv-dialog';
import { LeadDetailSheet } from '@/components/leads/lead-detail-sheet';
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
    <div className="space-y-5 pb-20">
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
            B2B prospect database with multi-field filtering, decision-maker contacts, and instant CSV export.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
            className="h-8 text-xs bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Lead
          </Button>
        </div>
      </div>

      {/* Advanced Multi-Filter Bar */}
      <Card className="border-neutral-800 bg-neutral-900/80 p-3.5 space-y-3">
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
      <Card className="border-neutral-800 bg-neutral-900/80 overflow-hidden">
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
                <TableHead className="text-neutral-400 text-xs font-semibold">Contact Info</TableHead>
                <TableHead className="text-neutral-400 text-xs font-semibold">Online Presence</TableHead>
                <TableHead className="text-neutral-400 text-xs font-semibold">Category & Location</TableHead>
                <TableHead className="text-neutral-400 text-xs font-semibold">Stage</TableHead>
                <TableHead className="text-neutral-400 text-xs font-semibold text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-neutral-800/60">
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-xs text-neutral-500">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-blue-500" />
                    Loading prospect database...
                  </TableCell>
                </TableRow>
              ) : leads.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-xs text-neutral-500">
                    No leads found matching your filters.
                  </TableCell>
                </TableRow>
              ) : (
                leads.map((lead) => {
                  const isSelected = selectedIds.includes(lead.id);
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

                      {/* Contact Info */}
                      <TableCell>
                        <div className="space-y-0.5">
                          {lead.businessEmail ? (
                            <a
                              href={`mailto:${lead.businessEmail}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-blue-400 hover:underline flex items-center gap-1 truncate max-w-[170px]"
                            >
                              <Mail className="h-3 w-3 shrink-0" /> {lead.businessEmail}
                            </a>
                          ) : (
                            <span className="text-neutral-600 text-[11px] italic">No email</span>
                          )}
                          {lead.businessPhone && (
                            <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                              <Phone className="h-3 w-3 shrink-0" /> {lead.businessPhone}
                            </div>
                          )}
                        </div>
                      </TableCell>

                      {/* Online Presence */}
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {lead.website ? (
                            <a
                              href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                              target="_blank"
                              rel="noreferrer"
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
                          {lead.facebookUrl && (
                            <a
                              href={lead.facebookUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-blue-400 hover:underline flex items-center gap-1"
                            >
                              <Facebook className="h-3 w-3" /> FB
                            </a>
                          )}
                        </div>
                      </TableCell>

                      {/* Category & Location */}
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

                      {/* Stage */}
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="text-[10px] font-mono border-blue-500/30 text-blue-300 bg-blue-950/40"
                        >
                          {lead.status}
                        </Badge>
                      </TableCell>

                      {/* Actions */}
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openCreateModal(lead)}
                            className="h-7 w-7 text-neutral-400 hover:text-white"
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => handleDeleteLead(lead.id, e)}
                            className="h-7 w-7 text-neutral-400 hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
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

        {/* Pagination Bar */}
        <div className="p-3 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400 bg-neutral-950/40">
          <span>
            Page {page} of {totalPages || 1}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 px-2 text-xs border-neutral-800 text-neutral-300"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="h-7 px-2 text-xs border-neutral-800 text-neutral-300"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Floating Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-neutral-900 border border-neutral-700/80 rounded-2xl shadow-2xl px-5 py-3 flex items-center gap-3 backdrop-blur-md animate-in fade-in slide-in-from-bottom-4 duration-200">
          <Badge className="bg-blue-600 text-white font-medium text-xs px-2.5 py-0.5">
            {selectedIds.length} Selected
          </Badge>

          <div className="h-4 w-px bg-neutral-700" />

          {/* Bulk Move Stage */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-neutral-300">Stage:</span>
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as any)}
              className="h-7 px-2 rounded bg-neutral-950 border border-neutral-800 text-xs text-white"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <Button
              size="sm"
              onClick={handleBulkMoveStage}
              disabled={isBulkOperating}
              className="h-7 text-xs bg-blue-600 hover:bg-blue-500 text-white"
            >
              Apply
            </Button>
          </div>

          <div className="h-4 w-px bg-neutral-700" />

          {/* Bulk Export */}
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleExportCsv(true)}
            className="h-7 text-xs border-neutral-700 text-neutral-200 hover:text-white"
          >
            <Download className="mr-1 h-3 w-3" /> Export Selected
          </Button>

          {/* Bulk Delete */}
          <Button
            size="sm"
            variant="ghost"
            onClick={handleBulkDelete}
            disabled={isBulkOperating}
            className="h-7 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/30"
          >
            <Trash2 className="mr-1 h-3 w-3" /> Delete
          </Button>

          {/* Clear */}
          <button
            onClick={() => setSelectedIds([])}
            className="text-neutral-400 hover:text-white p-1"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Slide-out Lead Details Drawer */}
      {selectedLeadForSheet && (
        <LeadDetailSheet
          lead={selectedLeadForSheet}
          open={isSheetOpen}
          onOpenChange={(open) => {
            setIsSheetOpen(open);
            if (!open) fetchLeads();
          }}
          onLeadUpdated={fetchLeads}
        />
      )}

      {/* CSV Import Modal */}
      <ImportCsvDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onImportSuccess={() => {
          fetchLeads();
          fetchFilterOptions();
        }}
      />

      {/* Create / Edit Lead Modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-xl shadow-2xl p-6 space-y-4">
            <DialogHeader>
              <DialogTitle className="text-white text-base">
                {editingLead ? 'Edit Lead' : 'Add New Prospect'}
              </DialogTitle>
              <DialogDescription className="text-xs text-neutral-400">
                Enter business details, contact information, and observed pain points.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSaveLead} className="space-y-3.5">
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Business Name *</Label>
                <Input
                  required
                  placeholder="Apex Dental Clinic"
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                  className="h-8 text-xs bg-neutral-950 border-neutral-800 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Business Email</Label>
                  <Input
                    type="email"
                    placeholder="contact@apexdental.com"
                    value={formData.businessEmail}
                    onChange={(e) => setFormData({ ...formData, businessEmail: e.target.value })}
                    className="h-8 text-xs bg-neutral-950 border-neutral-800 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Business Phone</Label>
                  <Input
                    placeholder="+1 555-0199"
                    value={formData.businessPhone}
                    onChange={(e) => setFormData({ ...formData, businessPhone: e.target.value })}
                    className="h-8 text-xs bg-neutral-950 border-neutral-800 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Website</Label>
                  <Input
                    placeholder="https://apexdental.com"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    className="h-8 text-xs bg-neutral-950 border-neutral-800 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Facebook URL</Label>
                  <Input
                    placeholder="https://facebook.com/apexdental"
                    value={formData.facebookUrl}
                    onChange={(e) => setFormData({ ...formData, facebookUrl: e.target.value })}
                    className="h-8 text-xs bg-neutral-950 border-neutral-800 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Category / Niche</Label>
                  <Input
                    placeholder="Dental Care"
                    value={formData.businessCategory}
                    onChange={(e) => setFormData({ ...formData, businessCategory: e.target.value })}
                    className="h-8 text-xs bg-neutral-950 border-neutral-800 text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Location</Label>
                  <Input
                    placeholder="Austin, TX"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="h-8 text-xs bg-neutral-950 border-neutral-800 text-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Observed Bottleneck / Pain Point</Label>
                <Textarea
                  placeholder="e.g. Website takes 4.5s to load, no automated appointment booking system..."
                  value={formData.problem}
                  onChange={(e) => setFormData({ ...formData, problem: e.target.value })}
                  rows={3}
                  className="text-xs bg-neutral-950 border-neutral-800 text-white"
                />
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsCreateOpen(false)}
                  className="text-xs text-neutral-400"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
                >
                  {editingLead ? 'Update Lead' : 'Create Lead'}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
