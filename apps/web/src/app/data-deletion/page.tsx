'use client';

import React, { useState } from 'react';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Trash2 } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { BotProtectionField } from '@/components/public/BotProtectionField';
import { Button } from '@/components/ui/button';
import { NotAvailableState } from '@/components/ui/StatePanels';

const deletionRequestSchema = z.object({
  email: z.string().trim().email('Enter the email address to remove or suppress.'),
  businessName: z.string().trim().max(150).optional().default(''),
  requestType: z.enum(['SUPPRESS_EMAIL', 'DELETE_LEAD_RECORD', 'DELETE_WORKSPACE_ACCOUNT']),
  details: z.string().trim().max(1000).optional().default(''),
  captchaToken: z.string().min(1, 'Complete the bot-protection verification before submitting.'),
});

const deletionResponseSchema = z.object({
  received: z.boolean().optional().default(true),
  referenceId: z.string().optional(),
});

export default function DataDeletionPage() {
  const [email, setEmail] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [requestType, setRequestType] = useState<
    'SUPPRESS_EMAIL' | 'DELETE_LEAD_RECORD' | 'DELETE_WORKSPACE_ACCOUNT'
  >('DELETE_LEAD_RECORD');
  const [details, setDetails] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);
  const [referenceId, setReferenceId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFieldErrors({});
    setError(null);
    setNotAvailable(false);

    const parsed = deletionRequestSchema.safeParse({
      email,
      businessName,
      requestType,
      details,
      captchaToken,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        next[String(issue.path[0] ?? 'form')] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setSubmitting(true);
    const res = await apiRequest('/public/data-deletion', {
      method: 'POST',
      body: parsed.data,
      schema: deletionResponseSchema,
      _skipRefresh: true,
    });
    setSubmitting(false);

    if (res.ok) {
      setReferenceId(res.data?.referenceId ?? 'RECEIVED');
      setEmail('');
      setBusinessName('');
      setDetails('');
      setCaptchaToken('');
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else if (res.status === 429) {
      const waitSec = res.errorDetail?.retryAfterSeconds;
      setError(
        waitSec
          ? `Too many requests. Wait ${waitSec} seconds before submitting again.`
          : 'Too many requests. Please wait before submitting again.',
      );
    } else {
      setError(res.error ?? 'Could not submit your data deletion request.');
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-2xl rounded-xl border border-[#E3E0F4] bg-white p-6 sm:p-8 space-y-6">
        <header className="space-y-2">
          <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
            Data Deletion &amp; Opt-Out Request
          </h1>
          <p className="text-sm leading-relaxed text-[#464555]">
            Request removal of a business contact record, permanent email suppression, or deletion of
            a workspace account. Requests are verified before processing.
          </p>
        </header>

        {notAvailable && (
          <NotAvailableState
            feature="Public data deletion intake"
            endpoint="POST /api/public/data-deletion"
            gapId="GAP-F8-01"
          />
        )}

        {referenceId && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-lg border border-[#15803D]/30 bg-[#DCFCE7] p-4 text-xs text-[#14532D]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Data deletion request logged</p>
              <p className="mt-0.5">
                Reference ID: <span className="font-mono">{referenceId}</span>. We will verify and
                confirm completion by email.
              </p>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] p-3.5 text-xs text-[#93000A]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="del-email" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Email Address <span className="text-[#93000A]">*</span>
            </label>
            <input
              id="del-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@business.example"
              aria-invalid={Boolean(fieldErrors.email)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
            {fieldErrors.email && <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.email}</p>}
          </div>

          <div>
            <label htmlFor="del-business" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Business Name (Optional)
            </label>
            <input
              id="del-business"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
          </div>

          <div>
            <label htmlFor="del-type" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Request Type
            </label>
            <select
              id="del-type"
              value={requestType}
              onChange={(e) =>
                setRequestType(
                  e.target.value as
                    | 'SUPPRESS_EMAIL'
                    | 'DELETE_LEAD_RECORD'
                    | 'DELETE_WORKSPACE_ACCOUNT',
                )
              }
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            >
              <option value="DELETE_LEAD_RECORD">Delete B2B lead record &amp; add to suppression list</option>
              <option value="SUPPRESS_EMAIL">Add email to permanent Do-Not-Contact suppression list</option>
              <option value="DELETE_WORKSPACE_ACCOUNT">Delete my workspace user account</option>
            </select>
          </div>

          <div>
            <label htmlFor="del-details" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Additional Details (Optional)
            </label>
            <textarea
              id="del-details"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
          </div>

          <BotProtectionField
            token={captchaToken}
            onTokenChange={setCaptchaToken}
            error={fieldErrors.captchaToken}
          />

          <Button type="submit" variant="primary" loading={submitting} loadingText="Submitting...">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Submit Data Deletion Request
          </Button>
        </form>
      </div>
    </PublicLayout>
  );
}
