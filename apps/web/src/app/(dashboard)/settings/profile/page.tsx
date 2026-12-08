'use client';

import React, { useState } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import { changePasswordFormSchema } from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/button';
import { NotAvailableState, StatusChip } from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

export default function ProfileSettingsPage() {
  const { user, organization, role, refreshSession, logout } = useAuth();
  const toast = useToast();

  const [displayName, setDisplayName] = useState(user?.name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [profileNotAvailable, setProfileNotAvailable] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [savingPw, setSavingPw] = useState(false);
  const [pwNotAvailable, setPwNotAvailable] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || savingName) return;
    setSavingName(true);
    setProfileNotAvailable(false);
    try {
      const res = await apiRequest('/users/me', {
        method: 'PATCH',
        body: { name: displayName.trim() },
      });
      if (res.status === 404) {
        setProfileNotAvailable(true);
        return;
      }
      if (!res.ok) {
        toast.error(res.error ?? 'Could not update profile.');
        return;
      }
      await refreshSession();
      toast.success('Profile updated.');
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPw) return;
    setPwErrors({});
    setPwNotAvailable(false);

    const parsed = changePasswordFormSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setPwErrors(errs);
      return;
    }

    setSavingPw(true);
    try {
      const res = await apiRequest('/users/me/change-password', {
        method: 'POST',
        body: {
          currentPassword: parsed.data.currentPassword,
          newPassword: parsed.data.newPassword,
        },
      });
      if (res.status === 404) {
        setPwNotAvailable(true);
        return;
      }
      if (!res.ok) {
        toast.error(res.error ?? 'Could not change password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-2xl font-semibold text-[#1B1B24]">
            Profile &amp; security
          </h1>
          <p className="mt-1 text-sm text-[#464555]">
            Manage your account details, password, and active HttpOnly session.
          </p>
        </div>
        <StatusChip tone="info" label={`Role: ${role}`} />
      </div>

      {/* Profile Card */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
        <h2 className="font-headline text-base font-semibold text-[#1B1B24]">Account details</h2>
        <p className="mt-1 text-xs text-[#464555]">
          Workspace: <strong>{organization?.name ?? '—'}</strong> · Email:{' '}
          <span className="font-mono">{user?.email ?? '—'}</span>
        </p>

        {profileNotAvailable && (
          <div className="mt-3">
            <NotAvailableState
              feature="Profile editing"
              endpoint="PATCH /api/users/me"
              gapId="GAP-F2-04"
            />
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          <FormField id="profile-name" label="Display name" required>
            <input
              id="profile-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>
          <Button type="submit" variant="primary" loading={savingName} loadingText="Saving...">
            Save profile
          </Button>
        </form>
      </section>

      {/* Change Password Card */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">Change password</h2>
        </div>

        {pwNotAvailable && (
          <div className="mt-3">
            <NotAvailableState
              feature="Password change"
              endpoint="POST /api/users/me/change-password"
              gapId="GAP-F2-04"
            />
          </div>
        )}

        <form onSubmit={handleChangePassword} noValidate className="mt-4 space-y-4">
          <FormField
            id="pw-current"
            label="Current password"
            error={pwErrors.currentPassword}
            required
          >
            <input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>

          <FormField
            id="pw-new"
            label="New password"
            hint="At least 8 characters."
            error={pwErrors.newPassword}
            required
          >
            <input
              id="pw-new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>

          <FormField
            id="pw-confirm"
            label="Confirm new password"
            error={pwErrors.confirmPassword}
            required
          >
            <input
              id="pw-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3.5 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
            />
          </FormField>

          <Button type="submit" variant="primary" loading={savingPw} loadingText="Updating...">
            Update password
          </Button>
        </form>
      </section>

      {/* Session Sign Out */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
        <div>
          <h2 className="font-headline text-sm font-semibold text-[#1B1B24]">Current session</h2>
          <p className="text-xs text-[#464555]">
            Signing out clears your HttpOnly session cookie on this browser.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void logout()}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </Button>
      </section>
    </div>
  );
}
