import { expect, test } from '@playwright/test';

const PUBLIC_ROUTES = [
  '/welcome',
  '/how-it-works',
  '/features',
  '/compliance',
  '/privacy',
  '/terms',
  '/cookies',
  '/contact',
  '/data-deletion',
  '/unsubscribe?token=signed-unsubscribe-token-example-123456',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
];

const APP_ROUTES = [
  '/',
  '/dashboard',
  '/leads',
  '/leads/lead-mock-01',
  '/imports',
  '/search',
  '/templates',
  '/exports',
  '/analysis',
  '/analysis/lead-mock-01',
  '/email-studio',
  '/campaigns',
  '/campaigns/new',
  '/campaigns/camp-mock-01',
  '/agent',
  '/analytics',
  '/pipeline',
  '/sending-accounts',
  '/suppressions',
  '/settings/profile',
  '/settings/users',
  '/jobs',
  '/activity',
  '/settings',
];

async function signInAs(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login', { waitUntil: 'networkidle' });
  await page.getByLabel(/Work Email/i).fill(email);
  await page.getByLabel(/Password/i).fill('TestPassword!2026');
  await page.getByRole('button', { name: /Sign In/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 10000 });
}

test.describe('Button, Link & Role-Based Route Audit', () => {
  test('all public routes render cleanly with zero console errors or page errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('requestfailed', (req) => {
      const url = req.url();
      const errText = req.failure()?.errorText ?? '';
      // Ignore dev-only Webpack HMR/chunk aborts caused by rapid navigation
      if (url.includes('/_next/static/') && errText.includes('ERR_ABORTED')) return;
      errors.push(`requestfailed: ${req.method()} ${url} (${errText})`);
    });

    for (const route of PUBLIC_ROUTES) {
      const res = await page.goto(route, { waitUntil: 'networkidle' });
      expect(res?.status(), `Unexpected status on ${route}`).toBeLessThan(400);
      await expect(page.locator('main')).toBeVisible();
    }

    expect(errors).toEqual([]);
  });

  test('ADMIN can access every signed-in route with zero console or page errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('requestfailed', (req) => {
      const url = req.url();
      const errText = req.failure()?.errorText ?? '';
      // Ignore dev-only Webpack HMR/chunk aborts caused by rapid navigation
      if (url.includes('/_next/static/') && errText.includes('ERR_ABORTED')) return;
      errors.push(`requestfailed: ${req.method()} ${url} (${errText})`);
    });

    await signInAs(page, 'admin@mrm-demo.example');

    for (const route of APP_ROUTES) {
      const res = await page.goto(route, { waitUntil: 'networkidle' });
      expect(res?.status(), `Unexpected status on ${route}`).toBeLessThan(400);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.getByText(/Access restricted \(403\)/i)).toHaveCount(0);
    }

    expect(errors).toEqual([]);
  });

  test('MANAGER accesses operational screens and gets 403 UI on Admin-only routes', async ({
    page,
  }) => {
    await signInAs(page, 'manager@mrm-demo.example');

    for (const allowed of ['/leads', '/imports', '/exports', '/email-studio', '/campaigns']) {
      await page.goto(allowed, { waitUntil: 'networkidle' });
      await expect(page.getByText(/Access restricted \(403\)/i)).toHaveCount(0);
    }

    for (const adminOnly of [
      '/sending-accounts',
      '/suppressions',
      '/settings/users',
      '/jobs',
      '/activity',
      '/settings',
    ]) {
      await page.goto(adminOnly, { waitUntil: 'networkidle' });
      await expect(page.getByText(/Access restricted \(403\)/i)).toBeVisible();
    }
  });

  test('VIEWER sees masked emails on Leads and gets 403 UI on write/Admin screens', async ({
    page,
  }) => {
    await signInAs(page, 'viewer@mrm-demo.example');

    await page.goto('/leads', { waitUntil: 'networkidle' });
    await expect(page.getByText(/\*\*\*@/).first()).toBeVisible();

    for (const restricted of ['/imports', '/search', '/exports', '/settings/users', '/settings']) {
      await page.goto(restricted, { waitUntil: 'networkidle' });
      await expect(page.getByText(/Access restricted \(403\)/i)).toBeVisible();
    }
  });
});
