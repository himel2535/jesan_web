import { expect, test, type Page } from '@playwright/test';

/**
 * Phones: no page runs past the screen's edge, and the top bar keeps the same room on both sides
 * (the menu glyph on the left, the avatar on the right) with the switcher next to the menu button.
 */
const PAGES = [
  '/',
  '/account/profile',
  '/b/example-cement',
  '/b/example-cement/customers',
  '/b/example-cement/customers/new',
  '/b/example-cement/customers/territory',
  '/b/example-cement/suppliers',
  '/b/example-cement/products',
  '/b/example-cement/purchases',
  '/b/example-cement/purchases/new',
  '/b/example-cement/stock',
  '/b/example-cement/sales',
  '/b/example-cement/sales/new',
  '/b/example-cement/deliveries',
  '/b/example-cement/collections',
  '/b/example-cement/expenses',
  '/b/example-cement/expenses/new',
  '/b/example-cement/accounts',
  '/b/example-cement/bank-accounts',
  '/b/example-cement/capital',
  '/b/example-cement/capital/entries',
  '/b/example-cement/balance-sheet',
  '/b/example-cement/balance-sheet/loans',
  '/b/example-cement/cashbook',
  '/b/example-cement/commission',
  '/b/example-cement/approvals',
  '/b/example-cement/reports',
  '/b/example-cement/reports/sales',
  '/b/example-cement/reports/dues',
  '/b/example-cement/reports/stock',
  '/b/example-cement/reports/fiscal-year',
  '/b/example-cement/settings',
  '/b/example-cement/settings/roles',
  '/b/example-cement/settings/users',
];

// A real phone: touch, and scrollbars that float over the page instead of taking room.
test.use({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true });

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

for (const theme of ['glass', 'night']) {
  test(`phones (${theme}): the top bar fits, its sides match, no page scrolls sideways`, async ({
    page,
  }) => {
    await page.context().addCookies([
      { name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' },
      { name: 'theme', value: theme, url: 'http://localhost:3000' },
    ]);
    await signIn(page);

    for (const path of PAGES) {
      await page.goto(path);
      const header = page.locator('header.app-topbar');
      const menu = header.getByRole('button', { name: 'Open menu' });
      const switcher = header.getByRole('button', { name: 'Switch business' });
      const user = header.getByRole('button', { name: 'User menu' });
      await expect(switcher, path).toBeVisible();

      const glyph = (await menu.locator('svg').boundingBox())!;
      const toggle = (await switcher.boundingBox())!;
      const avatar = (await user.boundingBox())!;
      // The page's own width: a desktop browser's scrollbar on a long page is not page room.
      const width = await page.evaluate(() => document.documentElement.clientWidth);
      // Everything on screen.
      expect(avatar.x + avatar.width, path).toBeLessThanOrEqual(width);
      expect(glyph.x, path).toBeGreaterThan(0);
      // Equal room left and right (the glyph's own artwork inset allows a few pixels).
      expect(Math.abs(glyph.x - (width - avatar.x - avatar.width)), path).toBeLessThanOrEqual(5);
      // The switcher sits right beside the menu button.
      expect(toggle.x - (glyph.x + glyph.width), path).toBeLessThanOrEqual(20);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBe(0);
    }
  });
}
