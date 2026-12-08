'use client';

import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Send } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';

export default function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [service, setService] = useState('Agency Demo / Onboarding');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim() || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/bookings/notify', {
        method: 'POST',
        body: {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          service,
          preferredDate: preferredDate || undefined,
          notes: message.trim(),
        },
      });
      if (!res.ok) {
        setError(res.error || 'Could not send booking request. Please try again.');
        return;
      }
      setSubmitted(true);
      setName('');
      setEmail('');
      setPhone('');
      setPreferredDate('');
      setMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-slate-50 px-4 py-16 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 md:grid-cols-2">
        <div className="space-y-6">
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">
            Book a Demo &amp; Contact Us
          </h1>
          <p className="text-base text-slate-600">
            Have questions about Enterprise onboarding, BYOK scraping, or custom agency workflows? Submit a booking request and our team will reply by email.
          </p>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <Mail className="h-5 w-5 text-blue-600" />
              <span>support@mrminfotech.com</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <MapPin className="h-5 w-5 text-blue-600" />
              <span>Sylhet, Bangladesh · MRM InfoTech</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          {submitted ? (
            <div className="flex flex-col items-center justify-center space-y-3 py-10 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              <h2 className="text-lg font-bold text-slate-900">Booking Request Sent</h2>
              <p className="text-sm text-slate-600">
                Thank you for reaching out. Our team has been notified by email and will respond shortly.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Send Another Request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700">Your Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Smith"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@agency.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+88017..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Service</label>
                  <select
                    value={service}
                    onChange={(e) => setService(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="Agency Demo / Onboarding">Agency Demo / Onboarding</option>
                    <option value="Custom Scraper & Integrations">Custom Scraper &amp; Integrations</option>
                    <option value="Enterprise Deployment">Enterprise Deployment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Preferred Date</label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">Message / Notes *</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us about your team and outreach goals..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Sending Booking Request...' : 'Send Booking Request'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
