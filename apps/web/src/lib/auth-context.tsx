'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  DEFAULT_ROLE_PERMISSIONS,
  mapPrismaRole,
  sessionUserSchema,
  type OrganizationContract,
  type Permission,
  type SessionUser,
  type WorkspaceRole,
} from '@/contracts';
import { apiRequest, registerUnauthenticatedHandler } from './api-client';
import { isMocksEnabled } from './env';

export interface AuthContextValue {
  user: SessionUser | null;
  organization: OrganizationContract | null;
  role: WorkspaceRole;
  permissions: readonly Permission[];
  loading: boolean;
  isAuthenticated: boolean;
  sessionError: string | null;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  switchMockRole: (nextRole: WorkspaceRole) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function maskEmailForViewer(email?: string | null): string {
  if (!email) return '—';
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    setSessionError(null);
    const res = await apiRequest('/auth/me', {
      method: 'GET',
      schema: sessionUserSchema,
      maxGetRetries: 0,
      _skipRefresh: true,
    });

    if (res.ok && res.data) {
      setUser(res.data);
    } else if (res.status === 401) {
      setUser(null);
    } else {
      setUser(null);
      setSessionError(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    registerUnauthenticatedHandler((returnPath) => {
      setUser(null);
      router.push(`/login?next=${encodeURIComponent(returnPath)}`);
    });
    return () => registerUnauthenticatedHandler(null);
  }, [router]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refreshSession();
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshSession]);

  const role: WorkspaceRole = useMemo(() => {
    if (!user) return 'VIEWER';
    if (user.workspaceRole) return user.workspaceRole;
    return mapPrismaRole(user.memberships[0]?.role);
  }, [user]);

  const permissions: readonly Permission[] = useMemo(() => {
    if (!user) return [];
    if (user.permissions && user.permissions.length > 0) return user.permissions;
    return DEFAULT_ROLE_PERMISSIONS[role];
  }, [user, role]);

  const logout = useCallback(async () => {
    await apiRequest('/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/login');
  }, [router]);

  const switchMockRole = useCallback(
    async (nextRole: WorkspaceRole) => {
      if (process.env.NODE_ENV === 'production' || !isMocksEnabled()) return;
      const email =
        nextRole === 'ADMIN'
          ? 'admin@mrm-demo.example'
          : nextRole === 'MANAGER'
            ? 'manager@mrm-demo.example'
            : 'viewer@mrm-demo.example';
      await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password: 'MockRoleSwitch!2026' },
      });
      await refreshSession();
    },
    [refreshSession],
  );

  const value: AuthContextValue = {
    user,
    organization: user?.organization ?? null,
    role,
    permissions,
    loading,
    isAuthenticated: Boolean(user),
    sessionError,
    refreshSession,
    logout,
    switchMockRole,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      user: null,
      organization: null,
      role: 'VIEWER',
      permissions: [],
      loading: false,
      isAuthenticated: false,
      sessionError: null,
      refreshSession: async () => undefined,
      logout: async () => undefined,
      switchMockRole: async () => undefined,
    };
  }
  return ctx;
}

/**
 * Convenience permission check hook backed by backend session permissions.
 * Hiding UI is for usability only — backend RBAC enforces every action.
 */
export function useCan(permission: Permission): boolean {
  const { permissions } = useAuth();
  return permissions.includes(permission);
}
