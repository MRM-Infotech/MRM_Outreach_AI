'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { registerUser, saveAuthSession } from '@/lib/auth-api';
import { getSafeApiErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Mail, Lock, User, Building, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    if (!name.trim()) {
      setFieldError('Full name is required.');
      return;
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFieldError('Please enter a valid work email address.');
      return;
    }
    if (password.length < 8) {
      setFieldError('Password must be at least 8 characters.');
      return;
    }

    setFieldError(null);
    try {
      setIsLoading(true);
      const session = await registerUser(
        name.trim(),
        cleanEmail,
        password,
        organizationName.trim() || undefined,
      );
      saveAuthSession(session);
      toast.success(`Welcome to MRM Outreach, ${session.user.name}!`);
      router.push('/dashboard');
    } catch (err) {
      const msg = getSafeApiErrorMessage(err, 'Unable to create workspace. Please verify your details.');
      setFieldError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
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
        <CardTitle className="text-2xl font-bold tracking-tight text-white">Create Workspace</CardTitle>
        <CardDescription className="text-neutral-400">
          Start reaching ideal clients with AI personalization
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
            <Label htmlFor="reg-name" className="text-neutral-300">Full Name</Label>
            <div className="relative">
              <User className="absolute left-3 top-3 h-4 w-4 text-neutral-500" aria-hidden="true" />
              <Input
                id="reg-name"
                autoComplete="name"
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="pl-9 bg-neutral-950 border-neutral-800 text-neutral-100 placeholder:text-neutral-600 focus-visible:ring-blue-500"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-org" className="text-neutral-300">
              Organization / Company <span className="text-neutral-500 text-xs">(Optional)</span>
            </Label>
            <div className="relative">
              <Building className="absolute left-3 top-3 h-4 w-4 text-neutral-500" aria-hidden="true" />
              <Input
                id="reg-org"
                autoComplete="organization"
                placeholder="Your organization name"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="pl-9 bg-neutral-950 border-neutral-800 text-neutral-100 placeholder:text-neutral-600 focus-visible:ring-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-email" className="text-neutral-300">Work Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-500" aria-hidden="true" />
              <Input
                id="reg-email"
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

          <div className="space-y-1.5">
            <Label htmlFor="reg-password" className="text-neutral-300">Password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-500" aria-hidden="true" />
              <Input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                placeholder="Min. 8 characters"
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
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating workspace...
              </>
            ) : (
              'Create Account'
            )}
          </Button>
          <p className="text-center text-xs text-neutral-400">
            Already have an account?{' '}
            <Link href="/login" className="font-medium text-blue-400 hover:underline">
              Sign in
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  );
}
