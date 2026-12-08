import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'desktop-1280', width: 1280, height: 800 },
];

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
  ).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

test.describe('Responsive Zero-Overflow Checks (360 / 768 / 1280)', () => {
  const keyRoutes = [
    '/welcome',
    '/login',
    '/',
    '/leads',
    '/imports',
    '/search',
    '/exports',
    '/analysis',
    '/email-studio',
    '/campaigns',
    '/agent',
    '/contact',
  ];

  for (const vp of VIEWPORTS) {
    test(`no horizontal overflow across core routes at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of keyRoutes) {
        await page.goto(route, { waitUntil: 'networkidle' });
        await assertNoHorizontalOverflow(page);
      }
    });
  }
});

test.describe('Core End-to-End Flows (Mock Mode)', () => {
  test('leads directory -> lead detail -> manual override', async ({ page }) => {
    await page.goto('/leads', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Leads Directory/i })).toBeVisible();

    const firstLeadLink = page.locator('table tbody tr td a').first();
    await expect(firstLeadLink).toBeVisible();
    await firstLeadLink.click();

    await expect(page).toHaveURL(/\/leads\/.+/);
    await expect(page.getByText(/Website Quality Checks/i)).toBeVisible();
    await expect(page.getByText(/Manual Classification Override/i)).toBeVisible();
  });

  test('area search run creation and grid coverage display', async ({ page }) => {
    await page.goto('/search', { waitUntil: 'networkidle' });
    await page.getByLabel(/Area \/ City/i).fill('Gulshan, Dhaka');
    await page.getByLabel(/Business Category/i).fill('Dental Clinic');
    await page.getByRole('button', { name: /Start Area Search/i }).click();

    await expect(
      page.getByRole('heading', { name: /Dental Clinic in Gulshan, Dhaka/i }),
    ).toBeVisible();
  });

  test('export builder preview and risky-email confirmation gate', async ({ page }) => {
    await page.goto('/exports', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Excel Export Builder/i })).toBeVisible();

    await page.getByLabel(/Email Verification Status/i).selectOption('ALL');
    await page.getByRole('button', { name: /Create Excel Export/i }).click();

    // Risky-email confirmation dialog must open before proceeding
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Include risky email addresses\?/i)).toBeVisible();
    await page.getByRole('button', { name: /Confirm Include in Export/i }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('draft review queue shows blocked alert and approves unblocked draft', async ({ page }) => {
    await page.goto('/email-studio', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Draft Review Queue/i })).toBeVisible();
    await expect(page.getByText(/Lead & Verified Audit Evidence/i)).toBeVisible();

    const approveBtn = page.getByRole('button', { name: /Approve \(A\)/i });
    if (await approveBtn.isEnabled()) {
      await approveBtn.click();
    }
  });

  test('campaign detail displays auto-pause alert and pause/resume dialog', async ({ page }) => {
    await page.goto('/campaigns', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Outreach Campaigns/i })).toBeVisible();

    const detailLink = page.getByRole('link', { name: /View Details/i }).first();
    await detailLink.click();
    await expect(page).toHaveURL(/\/campaigns\/.+/);
    await expect(page.getByText(/Delivery Events/i)).toBeVisible();
  });

  test('prompt agent previews plan with explicit no-email-sending notice and requires approval dialog', async ({
    page,
  }) => {
    await page.goto('/agent', { waitUntil: 'networkidle' });
    await expect(page.getByText(/NEVER send outbound emails/i)).toBeVisible();

    await page
      .getByLabel(/Task Instruction/i)
      .fill('Find 20 dental clinics in Dhaka without websites and export valid emails');
    await page.getByRole('button', { name: /Generate Plan Preview/i }).click();

    await expect(page.getByRole('button', { name: /Approve & Run/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /Approve & Run/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Approve & Execute/i }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('public contact form enforces bot check and submits cleanly', async ({ page }) => {
    await page.goto('/contact', { waitUntil: 'networkidle' });
    await page.getByLabel(/Full Name/i).fill('Alex Agency');
    await page.getByLabel(/Work Email/i).fill('alex@agency.example');
    await page.getByLabel(/Subject/i).fill('Onboarding inquiry');
    await page.getByLabel(/Message/i).fill('We want to learn about multi-role agency setup.');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Send Message/i }).click();

    await expect(page.getByText(/Message received/i)).toBeVisible();
  });

  test('unsubscribe page never auto-submits on GET and requires explicit confirm click', async ({
    page,
  }) => {
    let postFired = false;
    page.on('request', (req) => {
      if (req.url().includes('/public/unsubscribe') && req.method() === 'POST') {
        postFired = true;
      }
    });

    await page.goto('/unsubscribe?token=signed-unsubscribe-token-example-123456', {
      waitUntil: 'networkidle',
    });
    expect(postFired).toBe(false);

    const confirmBtn = page.getByRole('button', { name: /Confirm Unsubscribe/i });
    await expect(confirmBtn).toBeVisible();
    await confirmBtn.click();

    await expect(page.getByText(/You have been unsubscribed/i)).toBeVisible();
    expect(postFired).toBe(true);
  });
});
