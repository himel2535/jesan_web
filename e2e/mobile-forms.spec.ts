import { expect, test, type Page } from '@playwright/test';

/**
 * Phones: the input pages are compact. Short fields sit two to a row, and Save / Cancel stay at the
 * bottom of the screen without scrolling to the end of a long form.
 */
const HEIGHT = 760;
const FORMS = [
  '/b/example-cement/customers/new',
  '/b/example-cement/products/new',
  '/b/example-cement/suppliers/new',
  '/b/example-cement/expenses/new',
  '/b/example-cement/collections/new',
  '/b/example-cement/capital/entries/new',
  '/b/example-cement/sales/new',
  '/b/example-cement/purchases/new',
];

const LONG = ['/b/example-cement/sales/new', '/b/example-cement/purchases/new'];

test.use({ viewport: { width: 360, height: HEIGHT }, isMobile: true, hasTouch: true });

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

test('phones: Save and Cancel are on screen without scrolling, on every input page', async ({
  page,
}) => {
  await signIn(page);
  for (const path of FORMS) {
    await page.goto(path);
    const bar = page.locator('[data-form-actions]');
    await expect(bar, path).toBeVisible();
    const box = (await bar.boundingBox())!;
    // On screen before any scroll: right under a short form, at the screen's bottom edge on a long one.
    const bottom = Math.round(box.y + box.height);
    expect(bottom, path).toBeLessThanOrEqual(HEIGHT);
    if (LONG.includes(path)) expect(bottom, path).toBe(HEIGHT);
    const [save, cancel] = await Promise.all(
      [bar.getByRole('button').first(), bar.getByRole('button').last()].map((b) => b.boundingBox()),
    );
    // Side by side, Save wider.
    expect(Math.abs(save!.y - cancel!.y), path).toBeLessThan(4);
    expect(save!.width, path).toBeGreaterThan(cancel!.width);
    expect(save!.height, path).toBeGreaterThanOrEqual(40);
  }
});

test('phones: the customer form is short — names and balance/limit are side by side', async ({
  page,
}) => {
  await signIn(page);
  await page.goto('/b/example-cement/customers/new');
  const sameRow = async (a: RegExp, b: RegExp) => {
    const [first, second] = await Promise.all(
      [page.getByLabel(a), page.getByLabel(b)].map((l) => l.boundingBox()),
    );
    expect(Math.abs(first!.y - second!.y), `${a} / ${b}`).toBeLessThan(4);
    expect(second!.x, `${a} / ${b}`).toBeGreaterThan(first!.x + first!.width - 1);
  };
  await sameRow(/^Name \(English\)/, /^Name \(Bangla\)/);
  await sameRow(/^Opening due/, /^Credit limit/);
  // Everything above the Save bar fits in about one and a half screens.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeLessThan(HEIGHT * 1.15);
});
