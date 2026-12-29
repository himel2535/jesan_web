import { expect, test, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  manager: ['manager@example.com', 'e2e-manager-pass'],
  salesman: ['salesman@example.com', 'e2e-salesman-pass'],
} as const;

async function signIn(page: Page, who: keyof typeof ACCOUNTS, next = '/') {
  const [email, password] = ACCOUNTS[who];
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next.split('?')[0]);
}

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
});

test('territory tree: manager adds a zone that is its own territory; salesman only reads', async ({
  page,
  browser,
}) => {
  await signIn(page, 'manager', '/b/example-cement/customers/territory');
  const main = page.locator('main');
  await expect(main.getByText('Kishoreganj', { exact: true }).first()).toBeVisible();
  await expect(main.getByText('Station Road', { exact: true })).toBeVisible();
  await expect(main.getByText('Areas without a territory')).toBeVisible();

  await page.getByRole('button', { name: 'New zone' }).click();
  const dialog = page.getByRole('dialog', { name: 'New zone' });
  await dialog.getByLabel('Name (English)').fill('Narsingdi');
  await dialog.getByLabel('Name (Bangla)').fill('নরসিংদী');
  await dialog.getByLabel('This zone is also a territory').check();
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Created.')).toBeVisible();
  // The zone and its same-named territory both appear.
  await expect(main.getByText('Narsingdi', { exact: true })).toHaveCount(2);

  // A node's customer count links to the customer list filtered there.
  await page.getByRole('link', { name: 'Station Road: 1 customer' }).click();
  await page.waitForURL(/\/customers\?route=rt1/);
  await expect(page.getByRole('rowheader', { name: /Sample Store One/ })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(2);

  const salesman = await browser.newPage();
  await salesman
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  await signIn(salesman, 'salesman', '/b/example-cement/customers/territory');
  await expect(salesman.locator('main').getByText('Station Road', { exact: true })).toBeVisible();
  await expect(salesman.getByRole('button', { name: 'New zone' })).toHaveCount(0);
});

test('customer list filters by zone; the detail shows the whole place', async ({ page }) => {
  await signIn(page, 'manager', '/b/example-cement/customers');
  await page.getByLabel('Zone').selectOption({ label: 'Kishoreganj' });
  await page.waitForURL(/zone=zn1/);
  await expect(page.getByRole('rowheader', { name: /Sample Store One/ })).toBeVisible();
  await page.getByRole('link', { name: /Details.*Sample Store One/ }).click();
  await expect(page.locator('main')).toContainText(
    'Kishoreganj › Kishoreganj › Bhairab › Station Road › Bazar',
  );
});
