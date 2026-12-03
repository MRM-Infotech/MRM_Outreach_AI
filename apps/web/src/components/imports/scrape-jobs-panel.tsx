'use client';

import React, { useEffect, useState } from 'react';
import {
  Globe,
  Loader2,
  Play,
  RefreshCw,
  Upload,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { createScrapeJob, getScrapeJobs, ScrapeJob } from '@/lib/scrape-jobs-api';
import { getSafeApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ImportCsvDialog } from '@/components/leads/import-csv-dialog';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `scrape-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function ScrapeJobsPanel() {
  const [jobs, setJobs] = useState<ScrapeJob[]>([]);
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);
  const [urlsInput, setUrlsInput] = useState('');
  const [enqueueEnrichment, setEnqueueEnrichment] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCsvOpen, setIsCsvOpen] = useState(false);

  const loadJobs = async (silent = false) => {
    if (!silent) setIsLoadingJobs(true);
    try {
      const data = await getScrapeJobs();
      setJobs(data);
    } catch (err) {
      if (!silent) {
        toast.error(getSafeApiErrorMessage(err, 'Failed to load scrape jobs'));
      }
    } finally {
      if (!silent) setIsLoadingJobs(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  // Poll every 3s while any job is PENDING or PROCESSING
  useEffect(() => {
    const hasActiveJob = jobs.some((j) => j.status === 'PENDING' || j.status === 'PROCESSING');
    if (!hasActiveJob) return;

    const timer = setInterval(() => {
      loadJobs(true);
    }, 3000);

    return () => clearInterval(timer);
  }, [jobs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const rawLines = urlsInput
      .split(/[\n,]+/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (rawLines.length === 0) {
      setFormError('Enter at least 1 public http:// or https:// URL.');
      return;
    }

    if (rawLines.length > 25) {
      setFormError('Maximum 25 target URLs allowed per scrape job.');
      return;
    }

    for (const raw of rawLines) {
      try {
        const parsed = new URL(raw);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          setFormError(`Invalid protocol in "${raw}". Only http and https URLs are allowed.`);
          return;
        }
      } catch {
        setFormError(`Invalid URL format: "${raw}". Include https:// or http://.`);
        return;
      }
    }

    setFormError(null);
    setIsSubmitting(true);

    try {
      const res = await createScrapeJob({
        targetUrls: rawLines,
        enqueueEnrichment,
        idempotencyKey: generateIdempotencyKey(),
      });
      toast.success(
        res.idempotent
          ? 'Duplicate request detected — linked to existing scrape job.'
          : `Queued scrape job for ${rawLines.length} URL(s).`,
      );
      setUrlsInput('');
      await loadJobs(true);
    } catch (err) {
      const msg = getSafeApiErrorMessage(err, 'Unable to queue scrape job.');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lead Collection &amp; Scrape Jobs</h1>
          <p className="text-sm text-muted-foreground">
            Queue public business websites for SSRF-protected scraping, deduplication, and AI enrichment, or import CSV prospect lists.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsCsvOpen(true)}
            className="gap-1.5"
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadJobs(false)}
            className="gap-1.5"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Submit URLs Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4 text-blue-500" />
            Queue Website Scrape Job
          </CardTitle>
          <CardDescription>
            Paste up to 25 public http/https URLs (one per line or comma-separated).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400"
              >
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="scrape-urls">Target Website URLs (1–25)</Label>
              <Textarea
                id="scrape-urls"
                rows={5}
                placeholder={'https://exampleclinic.com\nhttps://acme-dental.com'}
                value={urlsInput}
                onChange={(e) => setUrlsInput(e.target.value)}
                aria-invalid={Boolean(formError)}
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={enqueueEnrichment}
                  onChange={(e) => setEnqueueEnrichment(e.target.checked)}
                  className="rounded border-border"
                />
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Automatically enqueue Gemini AI enrichment for newly discovered leads
              </label>

              <Button type="submit" disabled={isSubmitting} className="gap-1.5">
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Queueing...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Scrape Job
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Live Jobs Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Scrape Jobs</CardTitle>
          <CardDescription>
            Live status updates automatically every 3 seconds while jobs are active.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Target</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Found</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Duplicates Skipped</TableHead>
                <TableHead>Started</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingJobs ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                    Loading scrape jobs...
                  </TableCell>
                </TableRow>
              ) : jobs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-xs text-muted-foreground">
                    No scrape jobs submitted yet.
                  </TableCell>
                </TableRow>
              ) : (
                jobs.map((job) => {
                  const urls = Array.isArray(job.targetUrls) ? job.targetUrls : [job.targetUrl];
                  return (
                    <TableRow key={job.id}>
                      <TableCell className="max-w-[260px]">
                        <div className="truncate font-medium text-xs">{job.targetUrl}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {urls.length} URL{urls.length === 1 ? '' : 's'}
                        </div>
                        {job.errorMessage && (
                          <div className="text-[11px] text-rose-400 truncate mt-0.5">
                            {job.errorMessage}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            job.status === 'COMPLETED'
                              ? 'success'
                              : job.status === 'FAILED'
                              ? 'destructive'
                              : 'secondary'
                          }
                          className="gap-1 text-[10px]"
                        >
                          {job.status === 'COMPLETED' && <CheckCircle2 className="h-3 w-3" />}
                          {job.status === 'FAILED' && <AlertCircle className="h-3 w-3" />}
                          {(job.status === 'PENDING' || job.status === 'PROCESSING') && (
                            <Clock className="h-3 w-3" />
                          )}
                          {job.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-mono">{job.foundCount}</TableCell>
                      <TableCell className="text-xs font-mono text-emerald-500">
                        {job.createdCount}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-muted-foreground">
                        {job.skippedCount}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(job.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ImportCsvDialog
        open={isCsvOpen}
        onOpenChange={setIsCsvOpen}
        onSuccess={() => loadJobs(true)}
      />
    </div>
  );
}
