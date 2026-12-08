'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import {
  inviteUserFormSchema,
  workspaceMembersResponseSchema,
  type WorkspaceMember,
  type WorkspaceRole,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { FormField } from '@/components/ui/FormField';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  ErrorState,
  ForbiddenState,
  LoadingSkeleton,
  NotAvailableState,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';

export default function AdminUsersPage() {
  const canManageUsers = useCan('admin:users');
  const toast = useToast();

  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notAvailable, setNotAvailable] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('MANAGER');
  const [inviteError, setInviteError] = useState<string | undefined>();
  const [inviting, setInviting] = useState(false);

  const [deactivateTarget, setDeactivateTarget] = useState<WorkspaceMember | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setForbidden(false);
    setNotAvailable(false);
    const res = await apiRequest('/users', { schema: workspaceMembersResponseSchema });
    if (res.status === 403) {
      setForbidden(true);
    } else if (res.status === 404) {
      setNotAvailable(true);
    } else if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not load workspace users.');
    } else if (res.data) {
      setMembers(res.data.users);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!canManageUsers) {
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      void loadMembers();
    }, 0);
    return () => clearTimeout(timer);
  }, [canManageUsers, loadMembers]);

  if (!canManageUsers || forbidden) {
    return (
      <div className="mx-auto w-full max-w-4xl p-4 sm:p-6">
        <ForbiddenState message="Only Workspace Admins can view, invite, or manage member roles." />
      </div>
    );
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inviting) return;
    setInviteError(undefined);
    const parsed = inviteUserFormSchema.safeParse({ email: inviteEmail, role: inviteRole });
    if (!parsed.success) {
      setInviteError(parsed.error.issues[0]?.message);
      return;
    }

    setInviting(true);
    try {
      const res = await apiRequest('/users/invite', {
        method: 'POST',
        body: parsed.data,
      });
      if (res.status === 404) {
        setNotAvailable(true);
        return;
      }
      if (!res.ok) {
        toast.error(res.error ?? 'Could not send invitation.');
        return;
      }
      setInviteEmail('');
      toast.success(`Invited ${parsed.data.email} as ${parsed.data.role}.`);
      await loadMembers();
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (member: WorkspaceMember, nextRole: WorkspaceRole) => {
    const res = await apiRequest(`/users/${member.id}/role`, {
      method: 'PATCH',
      body: { role: nextRole },
    });
    if (!res.ok) {
      toast.error(res.error ?? 'Could not update member role.');
      return;
    }
    setMembers((prev) => prev.map((m) => (m.id === member.id ? { ...m, role: nextRole } : m)));
    toast.success(`Updated ${member.name}'s role to ${nextRole}.`);
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget || deactivating) return;
    setDeactivating(true);
    try {
      const res = await apiRequest(`/users/${deactivateTarget.id}/deactivate`, {
        method: 'PATCH',
      });
      if (!res.ok) {
        toast.error(res.error ?? 'Could not deactivate user.');
        return;
      }
      setMembers((prev) =>
        prev.map((m) =>
          m.id === deactivateTarget.id ? { ...m, isActive: false, status: 'DEACTIVATED' } : m,
        ),
      );
      toast.success(`Deactivated ${deactivateTarget.email}.`);
      setDeactivateTarget(null);
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-headline text-2xl font-semibold text-[#1B1B24]">
          Users &amp; workspace roles
        </h1>
        <p className="mt-1 text-sm text-[#464555]">
          Admin holds every permission and grants Manager or Viewer access to workspace members.
        </p>
      </div>

      {notAvailable && (
        <NotAvailableState
          feature="Workspace user & invite management"
          endpoint="GET/POST/PATCH /api/users/*"
          gapId="GAP-F2-05"
        />
      )}

      {errorMsg && <ErrorState message={errorMsg} onRetry={() => void loadMembers()} />}

      {/* Invite Form */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs">
        <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
          Invite team member
        </h2>
        <form onSubmit={handleInvite} noValidate className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <FormField id="invite-email" label="Work email" error={inviteError} required>
              <input
                id="invite-email"
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
              />
            </FormField>
          </div>
          <div className="sm:col-span-3">
            <FormField id="invite-role" label="Role">
              <select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:outline-none"
              >
                <option value="ADMIN">Admin</option>
                <option value="MANAGER">Manager</option>
                <option value="VIEWER">Viewer</option>
              </select>
            </FormField>
          </div>
          <div className="flex items-end sm:col-span-3">
            <Button
              type="submit"
              variant="primary"
              loading={inviting}
              loadingText="Inviting..."
              className="w-full"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Send invite
            </Button>
          </div>
        </form>
      </section>

      {/* Members Table */}
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E3E0F4] bg-white shadow-xs">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs">
            <thead className="border-b border-[#E3E0F4] bg-[#F5F2FF] text-[#464555]">
              <tr>
                <th className="px-4 py-3 font-semibold">Member</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E0F4]">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-[#F5F2FF]/60">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#1B1B24]">{m.name}</p>
                    <p className="font-mono text-[11px] text-[#464555]">{m.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <label htmlFor={`role-${m.id}`} className="sr-only">
                      Role for {m.name}
                    </label>
                    <select
                      id={`role-${m.id}`}
                      disabled={!m.isActive}
                      value={m.role === 'OWNER' ? 'ADMIN' : m.role === 'MEMBER' ? 'MANAGER' : m.role}
                      onChange={(e) => void handleRoleChange(m, e.target.value as WorkspaceRole)}
                      className="rounded-lg border border-[#E3E0F4] bg-white px-2.5 py-1.5 text-xs text-[#1B1B24] disabled:opacity-50"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="MANAGER">MANAGER</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <StatusChip
                      tone={
                        m.status === 'DEACTIVATED' || !m.isActive
                          ? 'danger'
                          : m.status === 'INVITED'
                            ? 'warning'
                            : 'success'
                      }
                      label={m.isActive ? m.status : 'DEACTIVATED'}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={!m.isActive}
                      onClick={() => setDeactivateTarget(m)}
                    >
                      Deactivate
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate workspace member?"
        description={`Deactivating ${deactivateTarget?.email ?? ''} immediately blocks their access on the next API request.`}
        confirmLabel="Deactivate user"
        variant="danger"
        loading={deactivating}
        onConfirm={handleConfirmDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
}
