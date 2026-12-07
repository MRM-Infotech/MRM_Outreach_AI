'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { loginUser, saveAuthSession } from '@/lib/auth-api';
import { getSafeApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Mail, Lock, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldError('Please enter a valid work email address.');
      return;
    }
    if (!password) {
      setFieldError('Please enter your password.');
      return;
    }

    setFieldError(null);
    try {
      setIsLoading(true);
      const session = await loginUser(cleanEmail, password);
      saveAuthSession(session);
      toast.success(`Welcome back, ${session.user.name}!`);
      router.push('/dashboard');
    } catch (err) {
      const msg = getSafeApiErrorMessage(err, 'Invalid email or password');
      setFieldError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="glass-card w-full rounded-2xl border-white/10 text-white shadow-2xl">
      <CardHeader className="space-y-2 text-center">
        <Link
          href="/"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#C6F432] text-[#0B0B0C] shadow-[0_0_24px_-4px_rgba(198,244,50,0.65)] transition hover:opacity-90"
          aria-label="MRM Outreach AI Home"
        >
          <Sparkles className="h-6 w-6" />
        </Link>
        <CardTitle className="text-2xl font-bold tracking-tight text-white">MRM Outreach AI</CardTitle>
        <CardDescription className="text-zinc-400">
          Sign in to your outreach workspace
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="space-y-4">
          {fieldError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
            >
              {fieldError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="login-email" className="text-neutral-300">Email Address</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-500" aria-hidden="true" />
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(fieldError)}
                className="pl-9 bg-neutral-950 border-neutral-800 text-neutral-100 placeholder:text-neutral-600 focus-visible:ring-blue-500"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="login-password" className="text-neutral-300">Password</Label>
              <Link href="/forgot-password" className="text-xs text-blue-400 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-500" aria-hidden="true" />
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9 bg-neutral-950 border-neutral-800 text-neutral-100 placeholder:text-neutral-600 focus-visible:ring-blue-500"
                required
              />
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          <Button
            type="submit"
            disabled={isLoading}
            className="btn-lime w-full rounded-lg"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              'Sign In'
            )}
          </Button>
          <p className="text-center text-xs text-neutral-400">
            Don&apos;t have an account?{' '}
            <Link href="/register" className="font-medium text-blue-400 hover:underline">
              Create one now
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
