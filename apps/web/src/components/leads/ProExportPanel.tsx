'use client';

import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Send, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/ToastProvider';
import {
  downloadProExportAction,
  generateIcebreakersAction,
  listBatchesAction,
  pushToGoogleSheetsAction,
} from '@/actions/scraper.actions';

export function ProExportPanel() {
  const toast = useToast();
  const [batches, setBatches] = useState<Array<{ batchTag: string; leadCount: number }>>([]);
  const [batchTag, setBatchTag] = useState('');
  const [preset, setPreset] = useState<'default' | 'instantly' | 'smartlead' | 'apollo' | 'hubspot'>('default');
  const [hasEmail, setHasEmail] = useState(false);
  const [hasPhone, setHasPhone] = useState(false);
  const [noWebsiteOnly, setNoWebsiteOnly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void listBatchesAction().then((res) => {
      if (res.ok && Array.isArray(res.data)) setBatches(res.data);
    });
  }, []);

  const currentFilters = {
    batchTag: batchTag || undefined,
    preset,
    hasEmail: hasEmail ? 'true' : undefined,
    hasPhone: hasPhone ? 'true' : undefined,
    hasWebsite: noWebsiteOnly ? 'false' : undefined,
  };

  const handleDownload = async (format: 'csv' | 'xlsx') => {
    setBusy(format);
    const res = await downloadProExportAction({ ...currentFilters, format });
    setBusy(null);
    if (res.ok) toast.success(`Downloaded ${preset.toUpperCase()} ${format.toUpperCase()} file.`);
    else toast.error(res.error || 'Export failed.');
  };

  const handleGenerateIcebreakers = async () => {
    setBusy('icebreakers');
    const res = await generateIcebreakersAction({ batchTag: batchTag || undefined, limit: 15 });
    setBusy(null);
    if (res.ok && res.data) {
      toast.success(`Generated personalized AI icebreakers for ${res.data.updated} leads!`);
    } else {
      toast.error(res.error || 'Could not generate icebreakers.');
    }
  };

  const handlePushSheets = async () => {
    setBusy('sheets');
    const res = await pushToGoogleSheetsAction(currentFilters);
    setBusy(null);
    if (res.ok && res.data) {
      toast.success(`Pushed ${res.data.pushed} leads directly to Google Sheets!`);
    } else {
      toast.error(res.error || 'Configure Google Sheets Webhook URL in Settings first.');
    }
  };

  return (
    <section className="rounded-2xl border border-[#E3E0F4] bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-[#3525CD]" />
          <h2 className="font-headline text-base font-bold text-[#1B1B24]">
            Pro Outreach CSV / Excel &amp; Google Sheets Exporter
          </h2>
        </div>
        <Button
          size="sm"
          variant="secondary"
          loading={busy === 'icebreakers'}
          loadingText="Writing Icebreakers..."
          onClick={handleGenerateIcebreakers}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#3525CD]" />
          Generate AI Icebreakers Column
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Filter by Scrape Batch / List</label>
          <select
            value={batchTag}
            onChange={(e) => setBatchTag(e.target.value)}
            className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm"
          >
            <option value="">All Workspace Leads</option>
            {batches.map((b) => (
              <option key={b.batchTag} value={b.batchTag}>
                {b.batchTag} ({b.leadCount} leads)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#1B1B24]">Outreach Tool CSV Preset</label>
          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as any)}
            className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm"
          >
            <option value="default">Full MRM B2B Sheet (WhatsApp, Socials, Tech Stack, Icebreaker)</option>
            <option value="instantly">Instantly.ai Ready CSV</option>
            <option value="smartlead">Smartlead.ai Ready CSV</option>
            <option value="apollo">Apollo.io Format</option>
            <option value="hubspot">HubSpot CRM Import</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 text-xs text-[#1B1B24]">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={hasEmail} onChange={(e) => setHasEmail(e.target.checked)} />
          <span>Only leads with Email</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={hasPhone} onChange={(e) => setHasPhone(e.target.checked)} />
          <span>Only leads with Phone</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={noWebsiteOnly} onChange={(e) => setNoWebsiteOnly(e.target.checked)} />
          <span>No-Website Businesses Only</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E3E0F4]">
        <Button variant="primary" size="sm" loading={busy === 'csv'} onClick={() => handleDownload('csv')}>
          <Download className="h-3.5 w-3.5" />
          Download Pro CSV
        </Button>
        <Button variant="secondary" size="sm" loading={busy === 'xlsx'} onClick={() => handleDownload('xlsx')}>
          <Download className="h-3.5 w-3.5" />
          Download Excel (.xlsx)
        </Button>
        <Button variant="secondary" size="sm" loading={busy === 'sheets'} onClick={handlePushSheets}>
          <Send className="h-3.5 w-3.5 text-emerald-600" />
          Push to Google Sheets
        </Button>
      </div>
    </section>
  );
}
