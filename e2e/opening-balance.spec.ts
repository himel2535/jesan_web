import { expect, test, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  owner: ['owner@example.com', 'e2e-owner-pass'],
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

test('owner sees the tab, switches fiscal year, creates and corrects an entry', async ({
  page,
}) => {
  await signIn(page, 'owner', '/b/example-cement/settings/users');
  await page.getByRole('link', { name: 'Opening Balance' }).click();
  await page.waitForURL((url) => url.pathname === '/b/example-cement/settings/opening-balance');

  // Seeded data is in FY 2024; the dropdown defaults to the current fiscal year.
  await page.getByLabel('Fiscal year').selectOption('FY 2024 (Jul 2024 – Jun 2025)');
  await expect(page.getByRole('cell', { name: 'July 2024' })).toBeVisible();
  // The owner sees the customer-due figure too (docs/API.md §১৪-খ), server-computed.
  await expect(page.getByRole('cell', { name: '৳22,000' })).toBeVisible();
  // ... and the cash collected that month, which counts as money in on Accounts and Cashbook.
  await expect(page.getByRole('cell', { name: '৳1,18,000' })).toBeVisible();

  // The go-live reconciliation banner (reused from the Reports page, docs/API.md §১৪-খ `goLiveCheck`).
  await expect(page.getByText('Hand-over does not match')).toBeVisible();
  await expect(page.getByText('See full report')).toBeVisible();

  // Switching the fiscal year refreshes the list (seeded data is only in FY 2024).
  await page.getByLabel('Fiscal year').selectOption('FY 2023 (Jul 2023 – Jun 2024)');
  await expect(page.getByText('No entries for this fiscal year yet.')).toBeVisible();
  await page.getByLabel('Fiscal year').selectOption('FY 2024 (Jul 2024 – Jun 2025)');
  await expect(page.getByRole('cell', { name: 'July 2024' })).toBeVisible();

  // Duplicate month → 409 shown without a field. Customer due is never a typed field here.
  await page.getByRole('button', { name: 'New entry' }).click();
  await expect(page.getByLabel('Customer due at month end')).toHaveCount(0);
  await page.getByLabel('Sales amount').fill('10000.00');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByText('A row for this fiscal year and month already exists.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  // Correct the existing month, with a mandatory reason; the due is shown read-only, not editable.
  await page.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Customer due at month end')).toBeVisible();
  await expect(page.getByLabel('Customer due at month end')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByText('Write why this is being changed (at least 3 characters).'),
  ).toBeVisible();
  await page.getByLabel('Sales amount').fill('150000.00');
  await page.getByLabel('Reason for the change').fill('matched against the old ledger');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The entry was updated.')).toBeVisible();
  await expect(page.getByRole('cell', { name: '৳1,50,000' })).toBeVisible();
  // The due recomputes server-side from the new sales figure (150000 - 118000 = 32000).
  await expect(page.getByRole('cell', { name: '৳32,000' })).toBeVisible();
});
