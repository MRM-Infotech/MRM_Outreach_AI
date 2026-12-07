'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  getMe,
  getStoredOrg,
  getStoredUser,
  logoutUser,
  Organization,
  saveAuthSession,
  User,
} from '@/lib/auth-api';
import AppShell from '@/components/layout/AppShell';
import { CommandMenu } from '@/components/layout/command-menu';
import { SiteFooter } from '@/components/layout/site-footer';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentOrg, setCurrentOrg] = useState<Organization | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);

  useEffect(() => {
    const cachedUser = getStoredUser();
    const cachedOrg = getStoredOrg();
    if (cachedUser) setCurrentUser(cachedUser);
    if (cachedOrg) setCurrentOrg(cachedOrg);

    let active = true;
    getMe()
      .then((profile) => {
        if (!active) return;
        const userObj = { id: profile.id, name: profile.name, email: profile.email };
        setCurrentUser(userObj);
        if (profile.organization) {
          setCurrentOrg(profile.organization);
          saveAuthSession({ user: userObj, organization: profile.organization });
        }
        setSessionExpired(false);
      })
      .catch(() => {
        if (active) {
          setSessionExpired(true);
        }
      });

    const handleSessionExpired = () => setSessionExpired(true);
    window.addEventListener('mrm:session-expired', handleSessionExpired);

    return () => {
      active = false;
      window.removeEventListener('mrm:session-expired', handleSessionExpired);
    };
  }, []);

  const handleLogout = async () => {
    await logoutUser();
    router.push('/login');
  };

  return (
    <>
      <CommandMenu open={commandMenuOpen} onOpenChange={setCommandMenuOpen} />
      <AppShell
        currentUser={currentUser}
        currentOrg={currentOrg}
        sessionExpired={sessionExpired}
        onOpenCommandMenu={() => setCommandMenuOpen(true)}
        onLogout={handleLogout}
        footer={<SiteFooter />}
      >
        {children}
      </AppShell>
    </>
  );
}
