'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import AppShell from '@/components/layout/AppShell';
import { CommandMenu } from '@/components/layout/command-menu';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, loading } = useAuth();
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      const nextParam =
        pathname && pathname.startsWith('/') ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${nextParam}`);
    }
  }, [loading, isAuthenticated, pathname, router]);

  if (loading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6FB] text-sm font-medium text-[#5A5D72]">
        Verifying workspace session...
      </div>
    );
  }

  return (
    <>
      <CommandMenu open={commandMenuOpen} onOpenChange={setCommandMenuOpen} />
      <AppShell>{children}</AppShell>
    </>
  );
}
