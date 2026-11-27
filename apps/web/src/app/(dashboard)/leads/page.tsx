"use client";

import React, { useState, useEffect, useTransition } from "react";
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
  Filter,
  UploadCloud,
} from "lucide-react";
import { toast, Toaster } from "sonner";
import {
  getLeads,
  createLead,
  updateLead,
  deleteLead,
  Lead,
  LeadFormData,
} from "@/lib/leads-api";
import { ImportCsvDialog } from "@/components/leads/import-csv-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { LeadDetailSheet } from "@/components/leads/lead-detail-sheet";

const STATUS_OPTIONS = [
  "ALL",
  "NEW",
  "READY",
  "ANALYZED",
  "QUALIFIED",
  "CONTACTED",
  "REPLIED",
  "CONVERTED",
  "NOT_INTERESTED",
  "INVALID",
] as const;

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  // Modal State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [detailLead, setDetailLead] = useState<Lead | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState<LeadFormData>({
    businessName: "",
    businessEmail: "",
    website: "",
    facebookUrl: "",
    businessPhone: "",
    businessCategory: "",
    location: "",
    problem: "",
    status: "NEW",
  });

  const fetchLeads = async () => {
    setIsLoading(true);
    try {
      const res = await getLeads({
        search: search.trim() || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        page,
        limit: 10,
      });
      setLeads(res.data);
      setTotal(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load leads");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLeads();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, statusFilter, page]);

  const handleOpenCreate = () => {
    setEditingLead(null);
    setFormData({
      businessName: "",
      businessEmail: "",
      website: "",
      facebookUrl: "",
      businessPhone: "",
      businessCategory: "",
      location: "",
      problem: "",
      status: "NEW",
    });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (lead: Lead) => {
    setEditingLead(lead);
    setFormData({
      businessName: lead.businessName,
      businessEmail: lead.businessEmail || "",
      website: lead.website || "",
      facebookUrl: lead.facebookUrl || "",
      businessPhone: lead.businessPhone || "",
      businessCategory: lead.businessCategory || "",
      location: lead.location || "",
      problem: lead.problem || "",
      status: lead.status,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.businessName.trim()) {
      toast.error("Business name is required");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingLead) {
        await updateLead(editingLead.id, formData);
        toast.success("Lead updated successfully!");
      } else {
        await createLead(formData);
        toast.success("Lead created successfully!");
      }
      setIsDialogOpen(false);
      fetchLeads();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Operation failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete lead "${name}"?`)) return;
    try {
      await deleteLead(id);
      toast.success("Lead soft-deleted successfully");
      fetchLeads();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to delete lead");
    }
  };

  const getStatusBadgeVariant = (status: Lead["status"]) => {
    switch (status) {
      case "NEW":
        return "default";
      case "QUALIFIED":
      case "CONVERTED":
        return "success";
      case "CONTACTED":
      case "REPLIED":
        return "secondary";
      case "NOT_INTERESTED":
      case "INVALID":
        return "destructive";
      default:
        return "outline";
    }
  };

  return (
    <div className="space-y-6">
      <Toaster richColors position="top-right" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Leads</h1>
            <Badge variant="secondary" className="text-xs px-2.5 py-0.5">
              {total} Total
            </Badge>
          </div>
          <p className="text-sm text-zinc-500 mt-1">
            Manage, verify, and personalize your cold email outreach prospects.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setIsImportOpen(true)}
            className="gap-2"
          >
            <UploadCloud className="h-4 w-4" /> Import CSV
          </Button>
          <Button onClick={handleOpenCreate} className="gap-2">
            <Plus className="h-4 w-4" /> Add Lead
          </Button>
        </div>
      </div>

      {/* Toolbar / Filters */}
      <Card className="border border-zinc-200 shadow-xs">
        <CardContent className="p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
            <Input
              placeholder="Search by company, email, location, category..."
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-zinc-400" />
            <select
              className="h-9 rounded-md border border-zinc-200 bg-white px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-950 dark:border-zinc-800 dark:bg-zinc-950"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === "ALL" ? "All Statuses" : opt}
                </option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Leads Data Table */}
      <Card className="border border-zinc-200 shadow-xs overflow-hidden">
        <Table>
          <TableHeader className="bg-zinc-50/50 dark:bg-zinc-900/50">
            <TableRow>
              <TableHead className="w-[240px]">Business Name</TableHead>
              <TableHead>Email / Phone</TableHead>
              <TableHead>Category / Location</TableHead>
              <TableHead>Web & Social</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-48 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-zinc-500">
                    <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                    <span>Loading leads...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : leads.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-48 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-zinc-500">
                    <p className="text-base font-medium">No leads found</p>
                    <p className="text-xs text-zinc-400">
                      Try adjusting your search criteria or add your first lead.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              leads.map((lead) => (
                <TableRow
                  key={lead.id}
                  className="cursor-pointer hover:bg-zinc-50/80 dark:hover:bg-zinc-900/80"
                  onClick={() => setDetailLead(lead)}
                >
                  <TableCell className="font-medium">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {lead.businessName}
                    </div>
                    {lead.problem && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 truncate max-w-[220px]">
                        {lead.problem}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1 text-xs">
                      {lead.businessEmail ? (
                        <div className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                          <Mail className="h-3.5 w-3.5 text-zinc-400" />
                          <span>{lead.businessEmail}</span>
                        </div>
                      ) : (
                        <span className="text-zinc-400 italic">No email</span>
                      )}
                      {lead.businessPhone && (
                        <div className="flex items-center gap-1.5 text-zinc-500">
                          <Phone className="h-3.5 w-3.5 text-zinc-400" />
                          <span>{lead.businessPhone}</span>
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1 text-xs">
                      <div className="font-medium text-zinc-800 dark:text-zinc-200">
                        {lead.businessCategory || "General"}
                      </div>
                      <div className="text-zinc-500">
                        {lead.location || "Remote / Unspecified"}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2 text-xs">
                      {lead.website ? (
                        <a
                          href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-blue-600 hover:underline"
                        >
                          <Globe className="h-3.5 w-3.5" />
                          <span>Website</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ) : null}
                      {lead.facebookUrl ? (
                        <a
                          href={lead.facebookUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 text-blue-500 hover:underline"
                        >
                          <Facebook className="h-3.5 w-3.5" />
                          <span>Facebook</span>
                        </a>
                      ) : null}
                      {!lead.website && !lead.facebookUrl && (
                        <span className="text-zinc-400 text-xs italic">-</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getStatusBadgeVariant(lead.status)}>
                      {lead.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenEdit(lead)}
                        className="h-8 w-8 text-zinc-600 hover:text-zinc-950"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(lead.id, lead.businessName)}
                        className="h-8 w-8 text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-zinc-200 flex items-center justify-between text-xs text-zinc-500">
          <div>
            Page {page} of {totalPages || 1}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {/* Add / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogHeader>
          <DialogTitle>{editingLead ? "Edit Lead" : "Add New Lead"}</DialogTitle>
          <DialogDescription>
            Enter the 7-column lead details. Normalization and duplicate checks run automatically.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="businessName">Business / Organization Name *</Label>
            <Input
              id="businessName"
              required
              placeholder="e.g. Acme Tech Innovations"
              value={formData.businessName}
              onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="businessEmail">Email Address</Label>
              <Input
                id="businessEmail"
                type="email"
                placeholder="contact@acme.com"
                value={formData.businessEmail}
                onChange={(e) => setFormData({ ...formData, businessEmail: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="businessPhone">Phone Number</Label>
              <Input
                id="businessPhone"
                placeholder="+1 (555) 000-0000"
                value={formData.businessPhone}
                onChange={(e) => setFormData({ ...formData, businessPhone: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                placeholder="https://acme.com"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="facebookUrl">Facebook URL</Label>
              <Input
                id="facebookUrl"
                placeholder="https://facebook.com/acme"
                value={formData.facebookUrl}
                onChange={(e) => setFormData({ ...formData, facebookUrl: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="businessCategory">Category</Label>
              <Input
                id="businessCategory"
                placeholder="SaaS / Healthcare / Retail"
                value={formData.businessCategory}
                onChange={(e) => setFormData({ ...formData, businessCategory: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                placeholder="New York, NY"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor="problem">Observed Pain Point / Problem</Label>
            <Textarea
              id="problem"
              placeholder="e.g. Website takes 6s to load, missing mobile viewport responsiveness."
              value={formData.problem}
              onChange={(e) => setFormData({ ...formData, problem: e.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="status">Lead Status</Label>
            <select
              id="status"
              className="flex h-9 w-full rounded-md border border-zinc-200 bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-zinc-950 dark:border-zinc-800"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
            >
              {STATUS_OPTIONS.filter((s) => s !== "ALL").map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving...
                </>
              ) : editingLead ? (
                "Update Lead"
              ) : (
                "Create Lead"
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      {/* Import CSV Dialog */}
      <ImportCsvDialog
        open={isImportOpen}
        onOpenChange={setIsImportOpen}
        onSuccess={fetchLeads}
      />
      {/* Lead Detail Drawer */}
      <LeadDetailSheet
        lead={detailLead}
        open={!!detailLead}
        onClose={() => setDetailLead(null)}
        onLeadUpdated={fetchLeads}
      />
    </div>
  );
}
