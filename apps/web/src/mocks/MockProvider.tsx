'use client';

import React, { useEffect, useState } from 'react';
import { isMocksEnabled } from '@/lib/env';

/**
 * Starts MSW in the browser ONLY in development when NEXT_PUBLIC_USE_MOCKS="true".
 * Because `process.env.NODE_ENV === 'production'` is dead-code-eliminated by Webpack,
 * `src/mocks/browser` and `msw` are never bundled into production builds.
 */
export function MockProvider({ children }: { children: React.ReactNode }) {
  const shouldMock = process.env.NODE_ENV !== 'production' && isMocksEnabled();
  const [ready, setReady] = useState(!shouldMock);

  useEffect(() => {
    if (!shouldMock) return;
    let active = true;
    (async () => {
      try {
        const { worker } = await import('./browser');
        await worker.start({
          onUnhandledRequest: 'bypass',
          serviceWorker: { url: '/mockServiceWorker.js' },
        });
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [shouldMock]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7FC] text-sm text-[#464555]">
        Initializing development mock workspace...
      </div>
    );
  }

  return <>{children}</>;
}
