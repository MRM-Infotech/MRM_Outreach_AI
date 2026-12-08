'use client';

import React, { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Globe, Loader2, MapPin, Pause, Play, Sparkles, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/ToastProvider';
import {
  createScrapePlanAction,
  downloadProExportAction,
  runDeepUrlCrawlAction,
  runScrapeChunkAction,
} from '@/actions/scraper.actions';

export function BatchScraperPanel() {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<'grid' | 'urls'>('grid');

  const [niche, setNiche] = useState('');
  const [location, setLocation] = useState('');
  const [subAreasText, setSubAreasText] = useState('');
  const [batchTag, setBatchTag] = useState('');
  const [deepCrawl, setDeepCrawl] = useState(true);
  const [urlsText, setUrlsText] = useState('');

  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const stopFlagRef = useRef(false);
  const pauseFlagRef = useRef(false);

  const [progress, setProgress] = useState({ current: 0, total: 0, created: 0, merged: 0 });
  const [activeBatchTag, setActiveBatchTag] = useState('');
  const [logs, setLogs] = useState<string[]>([]);

  const appendLog = (line: string) =>
    setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${line}`, ...prev].slice(0, 30));

  const waitWhilePaused = async () => {
    while (pauseFlagRef.current && !stopFlagRef.current) {
      await new Promise((r) => setTimeout(r, 400));
    }
  };

  const handleStartGridScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!niche.trim() || !location.trim()) {
      toast.error('Niche and Location are required.');
      return;
    }

    stopFlagRef.current = false;
    pauseFlagRef.current = false;
    setPaused(false);
    setRunning(true);
    setLogs([]);

    const subAreas = subAreasText
      .split(/[,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const planRes = await createScrapePlanAction({
      niche: niche.trim(),
      location: location.trim(),
      subAreas,
      batchTag: batchTag.trim() || undefined,
      deepCrawl,
    });

    if (!planRes.ok || !planRes.data) {
      toast.error(planRes.error || 'Could not build scrape plan.');
      setRunning(false);
      return;
    }

    const plan = planRes.data;
    setActiveBatchTag(plan.batchTag);
    setProgress({ current: 0, total: plan.totalChunks, created: 0, merged: 0 });
    appendLog(`Started Batch "${plan.batchTag}" with ${plan.totalChunks} sub-area chunks.`);

    let totalCreated = 0;
    let totalMerged = 0;

    for (const chunk of plan.chunks) {
      if (stopFlagRef.current) {
        appendLog('Stopped by user.');
        break;
      }
      await waitWhilePaused();
      if (stopFlagRef.current) break;

      appendLog(`Scanning chunk ${chunk.index}/${plan.totalChunks}: ${chunk.queryLocation}...`);
      const chunkRes = await runScrapeChunkAction({
        niche: plan.niche,
        queryLocation: chunk.queryLocation,
        batchTag: plan.batchTag,
        limit: 12,
        deepCrawl,
      });

      if (chunkRes.ok && chunkRes.data) {
        totalCreated += chunkRes.data.created;
        totalMerged += chunkRes.data.merged;
        appendLog(
          `Chunk ${chunk.index} done (${chunkRes.data.provider}): +${chunkRes.data.created} new, ${chunkRes.data.merged} merged.`,
        );
      } else {
        appendLog(`Chunk ${chunk.index} failed: ${chunkRes.error}`);
      }

      setProgress({
        current: chunk.index,
        total: plan.totalChunks,
        created: totalCreated,
        merged: totalMerged,
      });
    }

    setRunning(false);
    router.refresh();
    toast.success(`Batch "${plan.batchTag}" finished: ${totalCreated} new leads saved!`);
  };

  const handleStartUrlCrawl = async (e: React.FormEvent) => {
    e.preventDefault();
    const urls = urlsText
      .split(/[\n,\s]+/)
      .map((u) => u.trim())
      .filter((u) => u.includes('.'));

    if (urls.length === 0) {
      toast.error('Paste at least 1 website URL.');
      return;
    }

    stopFlagRef.current = false;
    pauseFlagRef.current = false;
    setPaused(false);
    setRunning(true);
    setLogs([]);

    const tag = batchTag.trim() || `URLS_${new Date().toISOString().slice(0, 10)}`;
    setActiveBatchTag(tag);

    const chunkSize = 5;
    const totalChunks = Math.ceil(urls.length / chunkSize);
    setProgress({ current: 0, total: totalChunks, created: 0, merged: 0 });

    let totalProcessed = 0;
    for (let i = 0; i < totalChunks; i++) {
      if (stopFlagRef.current) break;
      await waitWhilePaused();
      if (stopFlagRef.current) break;

      const slice = urls.slice(i * chunkSize, (i + 1) * chunkSize);
      appendLog(`Deep-crawling URLs ${i * chunkSize + 1}–${i * chunkSize + slice.length}...`);
      const res = await runDeepUrlCrawlAction({
        urls: slice,
        niche: niche.trim() || 'Business',
        location: location.trim() || undefined,
        batchTag: tag,
      });

      if (res.ok && res.data) {
        totalProcessed += res.data.processed;
        appendLog(`Crawled ${res.data.processed} sites (emails, WhatsApp & tech stack saved).`);
      } else {
        appendLog(`Batch error: ${res.error}`);
      }

      setProgress({ current: i + 1, total: totalChunks, created: totalProcessed, merged: 0 });
    }

    setRunning(false);
    router.refresh();
    toast.success(`Deep crawl finished: ${totalProcessed} websites processed.`);
  };

  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <section className="rounded-2xl border border-[#E3E0F4] bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-base font-bold text-[#1B1B24] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#3525CD]" />
            Pro Chunked Batch Scraper (Zero-Timeout Serverless)
          </h2>
          <p className="text-xs text-[#464555]">
            Scrape 100+ leads across sub-areas or deep-crawl bulk website lists with instant CSV export.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode('grid')}
            className={`rounded-md px-3 py-1.5 font-medium ${mode === 'grid' ? 'bg-[#3525CD] text-white' : 'text-[#464555]'}`}
          >
            <MapPin className="inline h-3.5 w-3.5 mr-1" />
            Sub-Area Grid Scraper
          </button>
          <button
            type="button"
            onClick={() => setMode('urls')}
            className={`rounded-md px-3 py-1.5 font-medium ${mode === 'urls' ? 'bg-[#3525CD] text-white' : 'text-[#464555]'}`}
          >
            <Globe className="inline h-3.5 w-3.5 mr-1" />
            Bulk Website Crawler
          </button>
        </div>
      </div>

      {mode === 'grid' ? (
        <form onSubmit={handleStartGridScrape} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Niche *</label>
              <input
                type="text"
                required
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="e.g. Restaurants, Dental Clinic"
                className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#1B1B24]">City / Country *</label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. New York, USA বা Dhaka"
                className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Batch / List Tag</label>
              <input
                type="text"
                value={batchTag}
                onChange={(e) => setBatchTag(e.target.value)}
                placeholder="e.g. NYC_Restaurants_Dec"
                className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Sub-Areas / ZIP Codes (Optional — comma separated, empty = auto 6-zone grid)
            </label>
            <input
              type="text"
              value={subAreasText}
              onChange={(e) => setSubAreasText(e.target.value)}
              placeholder="e.g. Manhattan, Brooklyn, Queens, Bronx বা Gulshan, Banani, Dhanmondi"
              className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#1B1B24] cursor-pointer">
              <input
                type="checkbox"
                checked={deepCrawl}
                onChange={(e) => setDeepCrawl(e.target.checked)}
                className="h-4 w-4 rounded border-[#E3E0F4]"
              />
              <span>Auto deep-crawl websites for Contact Emails, WhatsApp &amp; Tech Stack</span>
            </label>

            <div className="flex gap-2">
              {running ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      pauseFlagRef.current = !pauseFlagRef.current;
                      setPaused(pauseFlagRef.current);
                    }}
                  >
                    {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    {paused ? 'Resume' : 'Pause'}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      stopFlagRef.current = true;
                    }}
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop
                  </Button>
                </>
              ) : (
                <Button type="submit" variant="primary" size="sm">
                  <Play className="h-3.5 w-3.5" />
                  Start Batch Scrape
                </Button>
              )}
            </div>
          </div>
        </form>
      ) : (
        <form onSubmit={handleStartUrlCrawl} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              type="text"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="Category tag (e.g. E-commerce)"
              className="rounded-lg border border-[#E3E0F4] px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location tag (e.g. USA)"
              className="rounded-lg border border-[#E3E0F4] px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={batchTag}
              onChange={(e) => setBatchTag(e.target.value)}
              placeholder="Batch name (e.g. Shopify_Stores)"
              className="rounded-lg border border-[#E3E0F4] px-3 py-2 text-sm"
            />
          </div>

          <textarea
            rows={4}
            value={urlsText}
            onChange={(e) => setUrlsText(e.target.value)}
            placeholder={'Paste up to 200 website URLs (one per line):\nhttps://example1.com\nhttps://example2.com'}
            className="w-full rounded-lg border border-[#E3E0F4] px-3 py-2 font-mono text-xs"
          />

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" disabled={running}>
              {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
              Crawl Websites &amp; Extract Contacts
            </Button>
          </div>
        </form>
      )}

      {(progress.total > 0 || logs.length > 0) && (
        <div className="rounded-xl border border-[#E3E0F4] bg-[#F8F7FC] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#1B1B24]">
              Batch: <span className="font-mono text-[#3525CD]">{activeBatchTag}</span> — Chunk {progress.current}/{progress.total} ({pct}%)
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-emerald-700 font-semibold">+{progress.created} Saved</span>
              {progress.merged > 0 && <span className="font-mono text-amber-700">{progress.merged} Merged</span>}
              {activeBatchTag && !running && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => void downloadProExportAction({ format: 'csv', batchTag: activeBatchTag })}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Batch CSV
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void downloadProExportAction({ format: 'xlsx', batchTag: activeBatchTag })}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Excel (.xlsx)
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[#E3E0F4]">
            <div className="h-full rounded-full bg-[#3525CD] transition-all" style={{ width: `${pct}%` }} />
          </div>

          <div className="max-h-32 overflow-y-auto rounded-lg bg-white border border-[#E3E0F4] p-2.5 font-mono text-[11px] text-[#464555] space-y-1">
            {logs.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
