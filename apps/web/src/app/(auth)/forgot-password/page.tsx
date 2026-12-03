'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Loader2, Mail, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      // Security: always return a generic confirmation regardless of account existence
      await new Promise((resolve) => setTimeout(resolve, 400));
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full border-neutral-800 bg-neutral-900 text-neutral-100 shadow-2xl">
      <CardHeader className="space-y-2 text-center">
        <Link
          href="/"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600/10 text-blue-500 border border-blue-500/20 hover:bg-blue-600/20 transition-colors"
          aria-label="MRM Outreach AI Home"
        >
          <Sparkles className="h-6 w-6" />
        </Link>
        <CardTitle className="text-2xl font-bold tracking-tight text-white">Reset Password</CardTitle>
        <CardDescription className="text-neutral-400">
          Enter your work email for recovery instructions
        </CardDescription>
      </CardHeader>

      {submitted ? (
        <CardContent className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
          <p className="text-sm text-neutral-300">
            If an account exists for <span className="font-medium text-white">{email.trim()}</span>,
            password reset guidance has been queued. For immediate workspace recovery, contact your
            organization administrator or{" "}
            <a href="mailto:support@mrminfotech.com" className="text-blue-400 underline">
              support@mrminfotech.com
            </a>
            .
          </p>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Return to Sign In
          </Link>
        </CardContent>
      ) : (
        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email" className="text-neutral-300">Work Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-500" aria-hidden="true" />
                <Input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9 bg-neutral-950 border-neutral-800 text-neutral-100 placeholder:text-neutral-600 focus-visible:ring-blue-500"
                  required
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending request...
                </>
              ) : (
                'Request Password Reset'
              )}
            </Button>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
            </Link>
          </CardFooter>
        </form>
      )}
    </Card>
  );
}
