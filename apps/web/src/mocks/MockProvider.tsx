'use client';

import React, { useEffect, useState } from 'react';

let mockStartPromise: Promise<void> | null = null;
let mockReady = false;

/**
 * Starts MSW in the browser ONLY in development when NEXT_PUBLIC_USE_MOCKS="true".
 * Guarded directly with inline `process.env.NODE_ENV !== 'production'` so Webpack
 * DefinePlugin dead-code-eliminates `import('./browser')`, `handlers`, `fixtures`,
 * and `msw` completely from production bundles.
 * Uses a module-level singleton promise so React 19 StrictMode double-mounts
 * never call `worker.start()` twice concurrently.
 */
export function MockProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(
    () =>
      mockReady ||
      !(
        process.env.NODE_ENV !== 'production' &&
        process.env.NEXT_PUBLIC_USE_MOCKS === 'true'
      ),
  );

  useEffect(() => {
    if (
      process.env.NODE_ENV !== 'production' &&
      process.env.NEXT_PUBLIC_USE_MOCKS === 'true'
    ) {
      let active = true;
      if (!mockStartPromise) {
        mockStartPromise = (async () => {
          try {
            const { worker } = await import('./browser');
            await worker.start({
              quiet: true,
              onUnhandledRequest: 'bypass',
              serviceWorker: { url: '/mockServiceWorker.js' },
            });
          } catch (err) {
            console.warn('[MockProvider] MSW failed to start:', err);
          } finally {
            mockReady = true;
          }
        })();
      }
      void mockStartPromise.then(() => {
        if (active) setReady(true);
      });
      return () => {
        active = false;
      };
    }
    return undefined;
  }, []);

  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.NEXT_PUBLIC_USE_MOCKS === 'true' &&
    !ready
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F7FC] text-sm text-[#464555]">
        Initializing development mock workspace...
      </div>
    );
  }

  return <>{children}</>;
}
