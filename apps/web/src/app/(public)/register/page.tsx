'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail, RefreshCw, User } from 'lucide-react';
import AuthMascot, { type MascotMood } from '@/components/auth/AuthMascot';
import OtpTimer from '@/components/auth/OtpTimer';
import { apiRequest } from '@/lib/api-client';

export default function RegisterPage() {
  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [mood, setMood] = useState<MascotMood>('idle');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (step !== 'otp' || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, secondsLeft]);

  const handleTogglePassword = () => {
    const next = !showPassword;
    setShowPassword(next);
    setMood(next ? 'peek' : 'password');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ requiresOtp?: boolean; expiresIn?: number }>('/auth/register', {
        method: 'POST',
        body: { name, email, password },
      });
      if (!res.ok) {
        setMood('error');
        setError(res.error || 'Registration failed');
        return;
      }
      if (res.data?.requiresOtp) {
        setStep('otp');
        setSecondsLeft(res.data.expiresIn ?? 60);
        setMood('otp');
        return;
      }
      window.location.href = '/dashboard';
    } catch (err: any) {
      setMood('error');
      setError(err?.message || 'Could not create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim().length !== 6) {
      setMood('error');
      setError('Enter the 6-digit verification code from your email.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/auth/verify-otp', {
        method: 'POST',
        body: { email, otp: otp.trim() },
      });
      if (!res.ok) {
        setMood('error');
        setError(res.error || 'OTP expired or invalid');
        return;
      }
      window.location.href = '/dashboard';
    } catch (err: any) {
      setMood('error');
      setError(err?.message || 'Could not verify OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (secondsLeft > 0 || resending) return;
    setError('');
    setResending(true);
    try {
      const res = await apiRequest<{ expiresIn?: number }>('/auth/resend-otp', {
        method: 'POST',
        body: { email },
      });
      if (!res.ok) {
        setMood('error');
        setError(res.error || 'Could not resend OTP.');
        return;
      }
      setOtp('');
      setSecondsLeft(res.data?.expiresIn ?? 60);
      setMood('otp');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-4 flex items-center justify-center gap-2.5">
          <img
            src="/mrm.logo.jpeg"
            alt="MRM InfoTech Logo"
            className="h-10 w-10 rounded-xl object-cover shadow-sm"
          />
          <span className="text-base font-bold tracking-tight text-slate-900">
            MRM <span className="text-blue-600">InfoTech</span>
          </span>
        </div>
        <AuthMascot mood={mood} />

        <div className="mt-4 text-center">
          <h1 className="text-2xl font-bold text-slate-900">
            {step === 'details' ? 'Create Your Account' : 'Verify Your Email'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {step === 'details'
              ? 'Register to start discovering and auditing B2B leads.'
              : `Enter the 6-digit code sent to ${email}`}
          </p>
        </div>

        {error && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {step === 'details' ? (
          <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Full Name</label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onFocus={() => setMood('email')}
                  onChange={(e) => {
                    setName(e.target.value);
                    setMood('email');
                  }}
                  placeholder="John Doe"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pr-3 pl-10 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Work Email</label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onFocus={() => setMood('email')}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setMood('email');
                  }}
                  placeholder="you@company.com"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pr-3 pl-10 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Password</label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={password}
                  onFocus={() => setMood(showPassword ? 'peek' : 'password')}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setMood(showPassword ? 'peek' : 'password');
                  }}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-10 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleTogglePassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-2.5 right-3 rounded p-0.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Register'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-5">
            <OtpTimer secondsLeft={secondsLeft} />

            <div>
              <label className="block text-sm font-medium text-slate-700">6-Digit OTP Code</label>
              <div className="relative mt-1">
                <KeyRound className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pr-3 pl-10 text-center font-mono text-xl font-bold tracking-[0.45em] text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || secondsLeft === 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? 'Verifying...' : 'Verify & Register'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setStep('details');
                  setOtp('');
                  setError('');
                  setMood('idle');
                }}
                className="font-medium text-slate-500 hover:text-slate-800"
              >
                ← Back to Register
              </button>
              <button
                type="button"
                disabled={secondsLeft > 0 || resending}
                onClick={handleResendOtp}
                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                {resending ? 'Sending...' : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link className="font-semibold text-blue-600 hover:underline" href="/login">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
