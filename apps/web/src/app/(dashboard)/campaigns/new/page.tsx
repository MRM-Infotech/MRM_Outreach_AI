'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { ArrowLeft, Send } from 'lucide-react';
import { campaignSchema } from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { ForbiddenState } from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';
import { RiskyEmailConfirmDialog } from '@/components/leads/RiskyEmailConfirmDialog';

const createCampaignFormSchema = z.object({
  name: z.string().trim().min(3, 'Campaign name must be at least 3 characters.').max(140),
  description: z.string().trim().max(400).optional().default(''),
  senderIdentity: z.string().trim().email('Enter a valid verified sender email identity.'),
  dailyLimit: z.coerce.number().int().min(1, 'Minimum 1 email/day.').max(500, 'Maximum 500 emails/day.'),
  timezone: z.string().min(2),
  sendWindow: z.string().trim().min(5, 'Specify a send window (e.g. 09:00 - 17:00).'),
});

export default function NewCampaignPage() {
  const canManage = useCan('campaigns:manage');
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [senderIdentity, setSenderIdentity] = useState('outreach@mail.mrminfotech.com');
  const [dailyLimit, setDailyLimit] = useState('40');
  const [timezone, setTimezone] = useState('Asia/Dhaka');
  const [sendWindow, setSendWindow] = useState('09:00 - 17:00');
  const [websiteClassFilter, setWebsiteClassFilter] = useState('NO_WEBSITE');
  const [includeRiskyEmails, setIncludeRiskyEmails] = useState(false);
  const [riskyConfirmed, setRiskyConfirmed] = useState(false);
  const [riskyDialogOpen, setRiskyDialogOpen] = useState(false);
  const [trackOpens, setTrackOpens] = useState(false);
  const [trackClicks, setTrackClicks] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (!canManage) {
    return (
      <ForbiddenState message="Creating outreach campaigns requires Manager or Admin permissions." />
    );
  }

  const submitCampaign = async () => {
    setSubmitting(true);
    const res = await apiRequest('/campaigns', {
      method: 'POST',
      body: {
        name: name.trim(),
        description: description.trim() || null,
        senderIdentity: senderIdentity.trim(),
        dailyLimit: Number(dailyLimit),
        timezone,
        sendWindow: sendWindow.trim(),
        trackOpens,
        trackClicks,
        filters: {
          websiteClass: websiteClassFilter || undefined,
          includeRiskyEmails,
        },
      },
      schema: campaignSchema,
    });
    setSubmitting(false);
    setRiskyDialogOpen(false);

    if (res.ok && res.data) {
      toast.success(`Campaign "${res.data.name}" created in DRAFT status.`);
      router.push(`/campaigns/${encodeURIComponent(res.data.id)}`);
    } else {
      toast.error(res.error ?? 'Could not create campaign.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFieldErrors({});

    const parsed = createCampaignFormSchema.safeParse({
      name,
      description,
      senderIdentity,
      dailyLimit,
      timezone,
      sendWindow,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[String(issue.path[0] ?? 'form')] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    if (includeRiskyEmails && !riskyConfirmed) {
      setRiskyDialogOpen(true);
      return;
    }

    void submitCampaign();
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/campaigns"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3525CD] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Campaigns
        </Link>
        <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
          New Outreach Campaign
        </h1>
        <p className="text-sm text-[#464555]">
          Configure audience filters, sender identity, daily cap, and schedule window. New campaigns always start in DRAFT status.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-xl border border-[#E3E0F4] bg-white p-6 space-y-6"
      >
        <div className="space-y-4">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">1. Campaign Identity</h2>
          <div>
            <label htmlFor="camp-name" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Campaign Name <span className="text-[#93000A]">*</span>
            </label>
            <input
              id="camp-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Dhaka Dental Clinics — Website Redesign Q4"
              aria-invalid={Boolean(fieldErrors.name)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="camp-desc" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Description (Optional)
            </label>
            <textarea
              id="camp-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Target segment notes and offer focus..."
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
          </div>
        </div>

        <div className="space-y-4 border-t border-[#E3E0F4] pt-5">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">2. Audience Filters</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="camp-website-class" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Target Website Class
              </label>
              <select
                id="camp-website-class"
                value={websiteClassFilter}
                onChange={(e) => setWebsiteClassFilter(e.target.value)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              >
                <option value="">All eligible leads</option>
                <option value="NO_WEBSITE">No Website</option>
                <option value="SOCIAL_ONLY">Social Only</option>
                <option value="BROKEN">Broken Website</option>
                <option value="OUTDATED">Outdated Website</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] p-3 text-xs text-[#1B1B24]">
                <input
                  type="checkbox"
                  checked={includeRiskyEmails}
                  onChange={(e) => {
                    setIncludeRiskyEmails(e.target.checked);
                    setRiskyConfirmed(false);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-[#E3E0F4] text-[#3525CD]"
                />
                <span>
                  <span className="block font-medium">Include RISKY email addresses</span>
                  <span className="block text-[11px] text-[#464555]">
                    Requires explicit confirmation before campaign creation.
                  </span>
                </span>
              </label>
            </div>
          </div>
        </div>

        <div className="space-y-4 border-t border-[#E3E0F4] pt-5">
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">
            3. Sender Identity, Daily Cap &amp; Schedule
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="camp-sender" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Verified Sender Email <span className="text-[#93000A]">*</span>
              </label>
              <input
                id="camp-sender"
                type="email"
                value={senderIdentity}
                onChange={(e) => setSenderIdentity(e.target.value)}
                aria-invalid={Boolean(fieldErrors.senderIdentity)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 font-mono text-sm text-[#1B1B24]"
              />
              {fieldErrors.senderIdentity && (
                <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.senderIdentity}</p>
              )}
            </div>

            <div>
              <label htmlFor="camp-cap" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Daily Send Cap <span className="text-[#93000A]">*</span>
              </label>
              <input
                id="camp-cap"
                type="number"
                min={1}
                max={500}
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
                aria-invalid={Boolean(fieldErrors.dailyLimit)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 font-mono text-sm text-[#1B1B24]"
              />
              {fieldErrors.dailyLimit && (
                <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.dailyLimit}</p>
              )}
            </div>

            <div>
              <label htmlFor="camp-tz" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Timezone
              </label>
              <select
                id="camp-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              >
                <option value="Asia/Dhaka">Asia/Dhaka (UTC+6)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York</option>
                <option value="Europe/London">Europe/London</option>
              </select>
            </div>

            <div>
              <label htmlFor="camp-window" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Sending Window <span className="text-[#93000A]">*</span>
              </label>
              <input
                id="camp-window"
                type="text"
                value={sendWindow}
                onChange={(e) => setSendWindow(e.target.value)}
                placeholder="09:00 - 17:00"
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 font-mono text-sm text-[#1B1B24]"
              />
              {fieldErrors.sendWindow && (
                <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.sendWindow}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1 text-xs text-[#1B1B24]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={trackOpens}
                onChange={(e) => setTrackOpens(e.target.checked)}
                className="h-4 w-4 rounded border-[#E3E0F4] text-[#3525CD]"
              />
              <span>Track email opens</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={trackClicks}
                onChange={(e) => setTrackClicks(e.target.checked)}
                className="h-4 w-4 rounded border-[#E3E0F4] text-[#3525CD]"
              />
              <span>Track link clicks</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-[#E3E0F4] pt-4">
          <Link
            href="/campaigns"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E3E0F4] bg-white px-4 py-2 text-xs font-medium text-[#1B1B24] hover:bg-[#F5F2FF] sm:min-h-[38px]"
          >
            Cancel
          </Link>
          <Button type="submit" variant="primary" loading={submitting} loadingText="Creating...">
            <Send className="h-4 w-4" aria-hidden="true" />
            Create Campaign Draft
          </Button>
        </div>
      </form>

      <RiskyEmailConfirmDialog
        open={riskyDialogOpen}
        context="campaign"
        loading={submitting}
        onConfirm={() => {
          setRiskyConfirmed(true);
          void submitCampaign();
        }}
        onCancel={() => setRiskyDialogOpen(false)}
      />
    </div>
  );
}
