'use client';

import React, { useState } from 'react';
import { z } from 'zod';
import { AlertCircle, CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { PUBLIC_BUSINESS_CONFIG } from '@/lib/env';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { BotProtectionField } from '@/components/public/BotProtectionField';
import { Button } from '@/components/ui/button';
import { NotAvailableState } from '@/components/ui/StatePanels';

const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(120),
  email: z.string().trim().email('Enter a valid email address.'),
  subject: z.string().trim().min(3, 'Enter a short subject.').max(160),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(2000),
  captchaToken: z.string().min(1, 'Complete the bot-protection verification before submitting.'),
});

const contactResponseSchema = z.object({
  received: z.boolean().optional().default(true),
  referenceId: z.string().optional(),
});

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notAvailable, setNotAvailable] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFieldErrors({});
    setError(null);
    setNotAvailable(false);

    const parsed = contactFormSchema.safeParse({
      name,
      email,
      subject,
      message,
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
    const res = await apiRequest('/public/contact', {
      method: 'POST',
      body: parsed.data,
      schema: contactResponseSchema,
      _skipRefresh: true,
    });
    setSubmitting(false);

    if (res.ok) {
      setSubmittedRef(res.data?.referenceId ?? 'RECEIVED');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setCaptchaToken('');
    } else if (res.status === 404 || res.status === 501) {
      setNotAvailable(true);
    } else if (res.status === 429) {
      const waitSec = res.errorDetail?.retryAfterSeconds;
      setError(
        waitSec
          ? `Too many requests. Please wait ${waitSec} seconds and try again.`
          : 'Too many requests. Please wait before submitting again.',
      );
    } else {
      setError(res.error ?? 'Could not send your message. Please try again.');
    }
  };

  return (
    <PublicLayout>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <h1 className="font-headline text-3xl font-bold tracking-tight text-[#1B1B24]">
            Contact Us
          </h1>
          <p className="text-sm leading-relaxed text-[#464555]">
            Reach our team for workspace onboarding, compliance questions, or technical support.
          </p>

          <div className="rounded-xl border border-[#E3E0F4] bg-white p-5 space-y-3 text-sm">
            <p className="font-headline font-semibold text-[#1B1B24]">
              {PUBLIC_BUSINESS_CONFIG.name}
            </p>
            <p className="flex items-start gap-2 text-xs text-[#464555]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#3525CD]" aria-hidden="true" />
              <span>{PUBLIC_BUSINESS_CONFIG.address}</span>
            </p>
            <p className="flex items-center gap-2 text-xs">
              <Mail className="h-4 w-4 shrink-0 text-[#3525CD]" aria-hidden="true" />
              <a
                href={`mailto:${PUBLIC_BUSINESS_CONFIG.email}`}
                className="font-medium text-[#3525CD] hover:underline"
              >
                {PUBLIC_BUSINESS_CONFIG.email}
              </a>
            </p>
            <p className="flex items-center gap-2 text-xs">
              <Phone className="h-4 w-4 shrink-0 text-[#3525CD]" aria-hidden="true" />
              <a
                href={`tel:${PUBLIC_BUSINESS_CONFIG.phone.replace(/[^\d+]/g, '')}`}
                className="font-medium text-[#1B1B24] hover:text-[#3525CD] hover:underline"
              >
                {PUBLIC_BUSINESS_CONFIG.phone}
              </a>
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-[#E3E0F4] bg-white p-6 sm:p-8 lg:col-span-7 space-y-5">
          <h2 className="font-headline text-lg font-semibold text-[#1B1B24]">Send a Message</h2>

          {notAvailable && (
            <NotAvailableState
              feature="Public contact form submission"
              endpoint="POST /api/public/contact"
              gapId="GAP-F8-01"
            />
          )}

          {submittedRef && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-[#15803D]/30 bg-[#DCFCE7] p-4 text-xs text-[#14532D]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-semibold">Message received</p>
                <p className="mt-0.5">
                  Reference ID: <span className="font-mono">{submittedRef}</span>. Our team will
                  reply to your email address.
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="contact-name" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                  Full Name <span className="text-[#93000A]">*</span>
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.name)}
                  className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
                />
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.name}</p>
                )}
              </div>

              <div>
                <label htmlFor="contact-email" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                  Work Email <span className="text-[#93000A]">*</span>
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.email}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="contact-subject" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Subject <span className="text-[#93000A]">*</span>
              </label>
              <input
                id="contact-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                aria-invalid={Boolean(fieldErrors.subject)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              />
              {fieldErrors.subject && (
                <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.subject}</p>
              )}
            </div>

            <div>
              <label htmlFor="contact-message" className="mb-1 block text-xs font-medium text-[#1B1B24]">
                Message <span className="text-[#93000A]">*</span>
              </label>
              <textarea
                id="contact-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                aria-invalid={Boolean(fieldErrors.message)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
              />
              {fieldErrors.message && (
                <p className="mt-1 text-xs text-[#93000A]">{fieldErrors.message}</p>
              )}
            </div>

            <BotProtectionField
              token={captchaToken}
              onTokenChange={setCaptchaToken}
              error={fieldErrors.captchaToken}
            />

            <Button type="submit" variant="primary" loading={submitting} loadingText="Sending...">
              <Send className="h-4 w-4" aria-hidden="true" />
              Send Message
            </Button>
          </form>
        </section>
      </div>
    </PublicLayout>
  );
}
