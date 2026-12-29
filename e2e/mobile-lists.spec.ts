import { expect, test, type Page } from '@playwright/test';

/**
 * Phones: every list page's toolbar (search, filters, buttons) takes two lines at most, the
 * filters open in a sheet from the bottom, "New …" floats at the bottom corner and the records are
 * cards whose upper part opens the record.
 */
const LISTS: { path: string; create?: RegExp; cards?: RegExp }[] = [
  { path: '/b/example-cement/sales', create: /New order/ },
  { path: '/b/example-cement/deliveries' },
  { path: '/b/example-cement/collections', create: /Take a collection/ },
  { path: '/b/example-cement/purchases', create: /New purchase/ },
  { path: '/b/example-cement/customers', create: /New customer/, cards: /^Details of / },
  { path: '/b/example-cement/customers/areas', create: /New area/ },
  { path: '/b/example-cement/customers/salesmen' },
  { path: '/b/example-cement/customers/targets' },
  { path: '/b/example-cement/customers/territory' },
  { path: '/b/example-cement/products', create: /New product/, cards: /^Details of / },
  { path: '/b/example-cement/products/categories', create: /New category/ },
  { path: '/b/example-cement/suppliers', create: /New supplier/, cards: /^Details of / },
  { path: '/b/example-cement/stock', cards: /^Stock history of / },
  { path: '/b/example-cement/expenses', create: /Record an expense/ },
  { path: '/b/example-cement/expenses/categories', create: /New type/ },
  { path: '/b/example-cement/capital/entries', create: /Record capital/ },
  { path: '/b/example-cement/capital/investors', create: /Add investor/ },
  { path: '/b/example-cement/capital/transfers', create: /Send money/ },
  { path: '/b/example-cement/capital/method-transfers', create: /Move money/ },
  { path: '/b/example-cement/approvals' },
  { path: '/b/example-cement/cashbook' },
  { path: '/b/example-cement/accounts' },
];

// Two lines: the 44px first line, 8px between and the 36px chip line (and a little slack).
const TWO_LINES = 96;

test.use({ viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true });

async function signIn(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  await page.goto('/login');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test('phones: list toolbars take two lines at most; "New" floats; records are cards', async ({
  page,
}) => {
  await signIn(page);
  for (const { path, create, cards } of LISTS) {
    await page.goto(path);
    const bar = page.locator('[data-filter-bar]').first();
    await expect(bar, path).toBeVisible();
    const box = (await bar.boundingBox())!;
    expect(box.height, path).toBeLessThanOrEqual(TWO_LINES);
    if (create) {
      const fab = page.locator('[data-fab]');
      await expect(fab, path).toBeVisible();
      await expect(fab, path).toHaveAccessibleName(create);
      // In the bottom corner, inside the screen.
      const fabBox = (await fab.boundingBox())!;
      expect(fabBox.y + fabBox.height, path).toBeLessThanOrEqual(760);
      expect(fabBox.x + fabBox.width, path).toBeLessThanOrEqual(360);
    }
    if (cards) {
      await expect(page.getByRole('table'), path).toHaveCount(0);
      await expect(page.getByRole('link', { name: cards }).first(), path).toBeVisible();
    }
  }
});

test('phones: filters open in a sheet; a filter that is on shows as a chip with a ✕', async ({
  page,
}) => {
  await signIn(page);
  await page.goto('/b/example-cement/products');
  await page.getByRole('button', { name: 'Filters' }).click();
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await expect(sheet).toBeVisible();
  // The sheet sits at the bottom of the screen.
  const sheetBox = (await sheet.boundingBox())!;
  expect(Math.round(sheetBox.y + sheetBox.height)).toBe(760);
  await sheet.getByLabel('Status').selectOption('all');
  await sheet.getByRole('button', { name: 'Show results' }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/active=all/);
  const chip = page.getByRole('button', { name: 'Remove filter Status: All' });
  await expect(chip).toBeVisible();
  await expect(page.getByRole('button', { name: 'Filters, 1 on' })).toBeVisible();
  // Still two lines with the chip line.
  const box = (await page.locator('[data-filter-bar]').boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(TWO_LINES);
  await chip.click();
  await expect(page).not.toHaveURL(/active=/);
  await expect(chip).toBeHidden();
});
