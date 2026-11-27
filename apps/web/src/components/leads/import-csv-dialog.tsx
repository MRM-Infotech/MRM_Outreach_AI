"use client";

import React, { useState, useRef } from "react";
import {
  UploadCloud,
  FileText,
  AlertCircle,
  CheckCircle2,
  Copy,
  ArrowRight,
  Download,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  previewCsvImport,
  commitCsvImport,
  CsvPreviewResponse,
  ImportPreviewRow,
} from "@/lib/leads-api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";

interface ImportCsvDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  onImportSuccess?: () => void;
}

export function ImportCsvDialog({
  open,
  onOpenChange,
  onSuccess,
  onImportSuccess,
}: ImportCsvDialogProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [previewData, setPreviewData] = useState<CsvPreviewResponse | null>(null);
  const [strategy, setStrategy] = useState<"SKIP" | "UPDATE_EMPTY">("SKIP");
  const [isCommitting, setIsCommitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleReset = () => {
    setStep(1);
    setFile(null);
    setPreviewData(null);
    setStrategy("SKIP");
    setIsUploading(false);
    setIsCommitting(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.endsWith(".csv")) {
      toast.error("Please upload a valid .csv file");
      return;
    }

    setFile(selectedFile);
    await uploadAndPreview(selectedFile);
  };

  const uploadAndPreview = async (csvFile: File) => {
    setIsUploading(true);
    try {
      const res = await previewCsvImport(csvFile);
      setPreviewData(res);
      setStep(2);
      toast.success(
        `Parsed ${res.totalRows} rows: ${res.validCount} new, ${res.duplicateCount} duplicates`
      );
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to parse CSV file. Check format."
      );
      setFile(null);
    } finally {
      setIsUploading(false);
    }
  };

  const handleCommit = async () => {
    if (!previewData || previewData.rows.length === 0) return;

    setIsCommitting(true);
    try {
      const res = await commitCsvImport({
        duplicateStrategy: strategy,
        rows: previewData.rows,
      });

      toast.success(
        `Import Completed! Inserted: ${res.importedCount}, Updated: ${res.updatedCount}, Skipped: ${res.skippedCount}`
      );

      if (res.failedRows && res.failedRows.length > 0) {
        toast.warning(`${res.failedRows.length} rows encountered issues.`);
      }

      if (onSuccess) onSuccess();
      if (onImportSuccess) onImportSuccess();
      onOpenChange(false);
      handleReset();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to commit import.");
    } finally {
      setIsCommitting(false);
    }
  };

  const getRowBadge = (status: ImportPreviewRow["status"]) => {
    switch (status) {
      case "NEW":
        return <Badge variant="success">New</Badge>;
      case "DUPLICATE_DB":
        return <Badge variant="warning">In CRM</Badge>;
      case "DUPLICATE_FILE":
        return <Badge variant="secondary">File Dup</Badge>;
      case "INVALID":
        return <Badge variant="destructive">Invalid</Badge>;
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => {
        if (!val) handleReset();
        onOpenChange(val);
      }}
    >
      <DialogHeader>
        <DialogTitle className="text-xl flex items-center gap-2">
          <UploadCloud className="h-5 w-5 text-blue-600" />
          Import Leads from CSV
        </DialogTitle>
        <DialogDescription>
          {step === 1
            ? "Upload your leads CSV. Column headers are automatically detected and mapped."
            : "Review duplicates and validation before committing leads into your CRM database."}
        </DialogDescription>
      </DialogHeader>

      {/* STEP 1: Upload */}
      {step === 1 && (
        <div className="space-y-4 py-2">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl p-8 text-center hover:border-blue-500 hover:bg-blue-50/20 transition-all cursor-pointer flex flex-col items-center justify-center gap-3"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv"
              className="hidden"
            />
            {isUploading ? (
              <div className="flex flex-col items-center gap-2 text-zinc-500">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="text-sm font-medium">
                  Uploading and cross-checking duplicates...
                </span>
              </div>
            ) : (
              <>
                <div className="h-12 w-12 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-semibold text-zinc-800 dark:text-zinc-200">
                    Click to browse or drag & drop CSV file
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    Supports up to 5MB standard UTF-8 CSV
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900/50 p-3.5 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 space-y-1.5">
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              Auto-mapped 7 Standard Columns:
            </p>
            <div className="grid grid-cols-2 gap-1 text-[11px] text-zinc-500">
              <div>• Organization / Company (Required)</div>
              <div>• Email / Business Email</div>
              <div>• Website / URL</div>
              <div>• Phone / Mobile</div>
              <div>• Category / Niche</div>
              <div>• Location / City</div>
              <div>• Facebook URL / Page</div>
              <div>• Problem / Pain Point (Optional)</div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Preview & Duplicate Resolution */}
      {step === 2 && previewData && (
        <div className="space-y-4 py-2">
          {/* Summary Badges */}
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2">
              <div className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                {previewData.totalRows}
              </div>
              <div className="text-[11px] text-zinc-500">Total Rows</div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 dark:border-emerald-950 p-2">
              <div className="text-lg font-bold text-emerald-600">
                {previewData.validCount}
              </div>
              <div className="text-[11px] text-emerald-600">New Leads</div>
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 dark:border-amber-950 p-2">
              <div className="text-lg font-bold text-amber-600">
                {previewData.duplicateCount}
              </div>
              <div className="text-[11px] text-amber-600">Duplicates</div>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50/50 dark:border-red-950 p-2">
              <div className="text-lg font-bold text-red-600">
                {previewData.invalidCount}
              </div>
              <div className="text-[11px] text-red-600">Invalid</div>
            </div>
          </div>

          {/* Strategy Selector */}
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-3 space-y-2 bg-zinc-50/50 dark:bg-zinc-900/50">
            <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 block">
              Duplicate Handling Strategy:
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="strategy"
                  value="SKIP"
                  checked={strategy === "SKIP"}
                  onChange={() => setStrategy("SKIP")}
                  className="text-blue-600"
                />
                <span className="font-medium">Skip duplicates (Recommended)</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="radio"
                  name="strategy"
                  value="UPDATE_EMPTY"
                  checked={strategy === "UPDATE_EMPTY"}
                  onChange={() => setStrategy("UPDATE_EMPTY")}
                  className="text-blue-600"
                />
                <span className="font-medium">Fill missing fields only</span>
              </label>
            </div>
          </div>

          {/* Preview Scrollable Table */}
          <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg max-h-56 overflow-y-auto">
            <Table>
              <TableHeader className="bg-zinc-50 dark:bg-zinc-900 sticky top-0">
                <TableRow>
                  <TableHead className="w-12 text-center text-xs">#</TableHead>
                  <TableHead className="text-xs">Company</TableHead>
                  <TableHead className="text-xs">Email / Domain</TableHead>
                  <TableHead className="text-xs">Status</TableHead>
                  <TableHead className="text-xs">Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {previewData.rows.slice(0, 50).map((row) => (
                  <TableRow key={row.rowNumber}>
                    <TableCell className="text-xs text-center text-zinc-400">
                      {row.rowNumber}
                    </TableCell>
                    <TableCell className="text-xs font-medium truncate max-w-[140px]">
                      {row.data.businessName || "-"}
                    </TableCell>
                    <TableCell className="text-xs text-zinc-500 truncate max-w-[150px]">
                      {row.data.businessEmail || row.data.website || "-"}
                    </TableCell>
                    <TableCell>{getRowBadge(row.status)}</TableCell>
                    <TableCell className="text-[11px] text-zinc-400 truncate max-w-[140px]">
                      {row.reason || "Ready to insert"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {previewData.rows.length > 50 && (
            <p className="text-[11px] text-zinc-400 text-center">
              Showing first 50 rows of {previewData.rows.length} total.
            </p>
          )}

          <DialogFooter className="flex items-center justify-between sm:justify-between w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              disabled={isCommitting}
            >
              Back to Upload
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleCommit}
              disabled={isCommitting || previewData.validCount + previewData.duplicateCount === 0}
              className="gap-2"
            >
              {isCommitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Importing...
                </>
              ) : (
                `Import ${previewData.validCount} Leads`
              )}
            </Button>
          </DialogFooter>
        </div>
      )}
    </Dialog>
  );
}
