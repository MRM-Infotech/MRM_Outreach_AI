import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_ROLE_PERMISSIONS, type WorkspaceRole } from '@/contracts';
import { AuthProvider, maskEmailForViewer, useAuth, useCan } from '../auth-context';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

function PermissionProbe() {
  const { role, loading } = useAuth();
  const canDeleteLeads = useCan('leads:delete');
  const canWriteLeads = useCan('leads:write');
  const canSeeUnmasked = useCan('leads:email_unmasked');
  const canManageUsers = useCan('admin:users');

  if (loading) return <div>loading</div>;
  return (
    <div>
      <span data-testid="role">{role}</span>
      <span data-testid="delete">{String(canDeleteLeads)}</span>
      <span data-testid="write">{String(canWriteLeads)}</span>
      <span data-testid="unmasked">{String(canSeeUnmasked)}</span>
      <span data-testid="admin-users">{String(canManageUsers)}</span>
    </div>
  );
}

function mockSessionForRole(role: WorkspaceRole) {
  return vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        id: `usr-${role.toLowerCase()}`,
        name: `Test ${role}`,
        email: `${role.toLowerCase()}@mrm-demo.example`,
        workspaceRole: role,
        permissions: [...DEFAULT_ROLE_PERMISSIONS[role]],
        organization: { id: 'org-1', name: 'MRM Workspace', slug: 'mrm', isActive: true },
        memberships: [{ id: 'mem-1', role, organizationId: 'org-1', organizationName: 'MRM Workspace' }],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    ),
  );
}

describe('AuthProvider, useCan, and Viewer email masking', () => {
  const origFetch = global.fetch;

  afterEach(() => {
    cleanup();
    global.fetch = origFetch;
    vi.restoreAllMocks();
  });

  it('grants full permissions for ADMIN role', async () => {
    global.fetch = mockSessionForRole('ADMIN');
    render(
      <AuthProvider>
        <PermissionProbe />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('role')).toHaveTextContent('ADMIN'));
    expect(screen.getByTestId('delete')).toHaveTextContent('true');
    expect(screen.getByTestId('write')).toHaveTextContent('true');
    expect(screen.getByTestId('unmasked')).toHaveTextContent('true');
    expect(screen.getByTestId('admin-users')).toHaveTextContent('true');
  });

  it('grants operational write permissions but denies Admin-only actions for MANAGER', async () => {
    global.fetch = mockSessionForRole('MANAGER');
    render(
      <AuthProvider>
        <PermissionProbe />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('role')).toHaveTextContent('MANAGER'));
    expect(screen.getByTestId('write')).toHaveTextContent('true');
    expect(screen.getByTestId('unmasked')).toHaveTextContent('true');
    expect(screen.getByTestId('delete')).toHaveTextContent('false');
    expect(screen.getByTestId('admin-users')).toHaveTextContent('false');
  });

  it('enforces read-only permissions and email masking for VIEWER', async () => {
    global.fetch = mockSessionForRole('VIEWER');
    render(
      <AuthProvider>
        <PermissionProbe />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('role')).toHaveTextContent('VIEWER'));
    expect(screen.getByTestId('write')).toHaveTextContent('false');
    expect(screen.getByTestId('delete')).toHaveTextContent('false');
    expect(screen.getByTestId('unmasked')).toHaveTextContent('false');
    expect(screen.getByTestId('admin-users')).toHaveTextContent('false');
    expect(maskEmailForViewer('owner@clinic.example')).toBe('o***@clinic.example');
    expect(maskEmailForViewer(null)).toBe('—');
  });
});
