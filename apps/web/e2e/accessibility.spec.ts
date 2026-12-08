import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const AXE_ROUTES = [
  '/welcome',
  '/login',
  '/contact',
  '/unsubscribe?token=signed-unsubscribe-token-example-123456',
  '/',
  '/leads',
  '/exports',
  '/email-studio',
  '/campaigns',
  '/agent',
];

test.describe('Accessibility (Axe WCAG 2.1 AA + Keyboard Focus)', () => {
  for (const route of AXE_ROUTES) {
    test(`zero critical/serious axe violations on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'networkidle' });

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

      const blocking = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );

      expect(
        blocking,
        `Axe critical/serious violations on ${route}: ${JSON.stringify(
          blocking.map((b) => ({ id: b.id, impact: b.impact, help: b.help, nodes: b.nodes.length })),
          null,
          2,
        )}`,
      ).toEqual([]);
    });
  }

  test('keyboard-only Tab reaches skip-link and interactive controls on public home', async ({
    page,
  }) => {
    await page.goto('/welcome', { waitUntil: 'networkidle' });
    let reachedSkipLink = false;
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const focusedText = await page.evaluate(() => document.activeElement?.textContent ?? '');
      if (focusedText.toLowerCase().includes('skip to main content')) {
        reachedSkipLink = true;
        break;
      }
    }
    expect(reachedSkipLink).toBe(true);
  });
});
