import { expect, test } from '@playwright/test';

test.describe('Step 1 Frontend Baseline Smoke Tests', () => {
  test('renders custom 404 page with navigation link back home', async ({ page }) => {
    const response = await page.goto('/route-that-definitely-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: /Page not found/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Go to Home/i })).toHaveAttribute('href', '/');
  });

  test('renders mobile navigation menu and has zero horizontal overflow at 360px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');

    // Zero horizontal overflow check at 360px
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

    // Dynamic copyright year in footer
    const currentYear = String(new Date().getFullYear());
    await expect(page.locator('footer')).toContainText(currentYear);

    // Clickable logo links to homepage
    const logoLink = page.getByRole('link', { name: /MRM Outreach AI Home/i });
    await expect(logoLink).toHaveAttribute('href', '/');

    // Mobile menu opens and closes cleanly
    const drawer = page.getByTestId('mobile-nav-drawer');
    await expect(drawer).toHaveAttribute('data-open', 'false');

    await page.getByTestId('mobile-menu-button').click();
    await expect(drawer).toHaveAttribute('data-open', 'true');

    await page.getByTestId('mobile-menu-close').click();
    await expect(drawer).toHaveAttribute('data-open', 'false');
  });
});
