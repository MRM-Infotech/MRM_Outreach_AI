'use client';

import React, { useState } from 'react';
import AppShell from '@/components/layout/AppShell';
import { CommandMenu } from '@/components/layout/command-menu';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [commandMenuOpen, setCommandMenuOpen] = useState(false);

  return (
    <>
      <CommandMenu open={commandMenuOpen} onOpenChange={setCommandMenuOpen} />
      <AppShell>{children}</AppShell>
    </>
  );
}
