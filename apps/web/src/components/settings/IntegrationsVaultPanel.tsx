'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Save, Zap } from 'lucide-react';
import { scraperService } from '@/services/scraper.service';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/ToastProvider';

const KEY_LABELS: Record<string, { label: string; hint: string }> = {
  SERPER_API_KEY: {
    label: 'Serper.dev Maps API Key',
    hint: 'Fastest Google Maps scraping (2,500 free queries on serper.dev)',
  },
  GEMINI_API_KEY: {
    label: 'Google Gemini API Key (AIza...)',
    hint: 'Used for AI Lead Discovery, Audits & Personalized Icebreakers',
  },
  GOOGLE_PLACES_API_KEY: {
    label: 'Google Places API Key',
    hint: 'Official Google Maps Places fallback',
  },
  GOOGLE_SHEETS_WEBHOOK_URL: {
    label: 'Google Sheets Apps Script Web App URL',
    hint: 'Paste deployed Apps Script URL for 1-click Google Sheets sync',
  },
};

export function IntegrationsVaultPanel() {
  const toast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = async () => {
    const res = await scraperService.listSecrets();
    if (res.ok && Array.isArray(res.data)) setItems(res.data);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSave = async (keyName: string) => {
    const value = (inputs[keyName] || '').trim();
    if (!value) return;
    setBusyKey(keyName);
    const res = await scraperService.saveSecret(keyName, value);
    setBusyKey(null);
    if (res.ok) {
      toast.success(`${keyName} encrypted & saved!`);
      setInputs((p) => ({ ...p, [keyName]: '' }));
      await load();
    } else {
      toast.error(res.error || 'Failed to save key.');
    }
  };

  const handleTest = async (keyName: string) => {
    setBusyKey(`test_${keyName}`);
    const res = await scraperService.testSecret(keyName);
    setBusyKey(null);
    if (res.ok && res.data?.ok) toast.success(res.data.message);
    else toast.error(res.data?.message || res.error || 'Connection test failed.');
  };

  return (
    <section className="rounded-xl border border-[#E3E0F4] bg-white p-6 space-y-4">
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-[#3525CD]" />
        <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
          Scraper &amp; AI API Key Vault (AES-256 Encrypted)
        </h2>
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const meta = KEY_LABELS[item.keyName] || { label: item.keyName, hint: '' };
          return (
            <div
              key={item.keyName}
              className="rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#1B1B24]">{meta.label}</p>
                  <p className="text-[11px] text-[#464555]">{meta.hint}</p>
                </div>
                {item.configured ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] text-emerald-800">
                    <CheckCircle2 className="h-3 w-3" /> {item.masked} ({item.source})
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] text-amber-800">
                    Not configured
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  value={inputs[item.keyName] || ''}
                  onChange={(e) => setInputs((p) => ({ ...p, [item.keyName]: e.target.value }))}
                  placeholder={`Paste new ${item.keyName}...`}
                  className="flex-1 min-w-[200px] rounded-lg border border-[#E3E0F4] bg-white px-3 py-1.5 text-xs"
                />
                <Button
                  size="sm"
                  variant="primary"
                  loading={busyKey === item.keyName}
                  onClick={() => handleSave(item.keyName)}
                >
                  <Save className="h-3.5 w-3.5" /> Save
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busyKey === `test_${item.keyName}`}
                  onClick={() => handleTest(item.keyName)}
                >
                  <Zap className="h-3.5 w-3.5" /> Test
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
