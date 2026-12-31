import { expect, test, type Browser, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  owner: ['owner@example.com', 'e2e-owner-pass'],
  manager: ['manager@example.com', 'e2e-manager-pass'],
} as const;

async function as(browser: Browser, who: keyof typeof ACCOUNTS, next: string): Promise<Page> {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  const [email, password] = ACCOUNTS[who];
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next.split('?')[0]);
  return page;
}

test('owner reads the balance sheet by day, month and year with its records', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/balance-sheet');
  await expect(owner.getByRole('heading', { name: 'Balance Sheet' })).toBeVisible();
  // Default view is "All time": no compare toggle, no date picker.
  await expect(owner.getByText('Balanced')).toBeVisible();
  await expect(owner.getByRole('button', { name: 'All time' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(owner.getByRole('switch', { name: 'Compare with previous' })).toHaveCount(0);

  // Switch to Monthly: compare and date picker appear.
  await owner.getByRole('button', { name: 'Monthly' }).click();
  await expect(owner).toHaveURL(/view=monthly/);
  await expect(owner.getByText('৳19,50,000').first()).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: 'Previous' }).first()).toBeVisible();

  await owner.getByRole('switch', { name: 'Compare with previous' }).click();
  await expect(owner.getByRole('columnheader', { name: 'Previous' })).toHaveCount(0);

  await owner.getByRole('button', { name: 'Daily' }).click();
  await expect(owner).toHaveURL(/view=daily/);
  await owner.getByRole('button', { name: 'Yearly' }).click();
  await expect(owner.getByLabel('Fiscal year')).toBeVisible();

  const moneyIn = owner.getByRole('region', { name: 'Money in' });
  await expect(moneyIn.getByText('Sample Bank')).toBeVisible();
  await owner.getByRole('button', { name: 'Collections', exact: true }).click();
  await expect(moneyIn.getByText('Sample Bank')).toHaveCount(0);
  await expect(moneyIn.getByText('Sample Traders')).toBeVisible();
  await owner.getByRole('button', { name: 'Sales', exact: true }).click();
  await expect(owner.getByRole('region', { name: 'Sales' }).getByText('City Store')).toBeVisible();
});

test('the balance sheet prints on the letterhead sheet, for the period on screen', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/balance-sheet');
  // Switch to monthly first, then turn off compare so the print has no Previous column.
  await owner.getByRole('button', { name: 'Monthly' }).click();
  await owner.getByRole('switch', { name: 'Compare with previous' }).click();
  await expect(owner).toHaveURL(/compare=0/);
  await owner.getByRole('link', { name: 'Print', exact: true }).click();
  await expect(owner).toHaveURL(/\/balance-sheet\/print\?view=monthly.*compare=0/);
  const sheet = owner.locator('#main article');
  await expect(sheet.getByRole('heading', { level: 1, name: 'Balance Sheet' })).toBeVisible();
  await expect(sheet.getByRole('table', { name: 'Assets' })).toContainText('৳19,50,000');
  await expect(sheet.getByRole('columnheader', { name: 'Previous' })).toHaveCount(0);
  // Every record of the period, list by list.
  const moneyIn = sheet.getByRole('table', { name: 'Money in' });
  await expect(moneyIn.getByRole('row', { name: /COL-0007/ })).toContainText('Sample Traders');
  await expect(moneyIn.getByRole('row', { name: /LOAN-0001/ })).toBeVisible();
  await expect(sheet.getByRole('table', { name: 'Purchases' })).toContainText('PUR-0002');
  await expect(sheet.getByText('Approved by')).toBeVisible();
  await owner.getByRole('link', { name: 'Back to the report' }).click();
  await expect(owner).toHaveURL(/\/balance-sheet\?view=monthly.*compare=0/);
});

test('owner records a loan and repays part of it', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/balance-sheet/loans/new');
  await owner.getByLabel('Lender').fill('Sample Bank');
  await owner.getByLabel('Loan amount').fill('500000');
  await owner.getByRole('button', { name: 'Save' }).click();
  await expect(owner.getByRole('heading', { name: 'Record a repayment' })).toBeVisible();
  await owner.getByLabel('Principal').first().fill('50000');
  await owner.getByLabel('Interest').first().fill('5000');
  await owner.getByRole('button', { name: 'Save repayment' }).click();
  await expect(owner.getByText('The repayment was saved.')).toBeVisible();
  await expect(owner.getByText('৳4,50,000')).toBeVisible();
});

test('a manager cannot open the balance sheet', async ({ browser }) => {
  const manager = await as(browser, 'manager', '/b/example-cement/balance-sheet');
  await expect(manager.getByRole('button', { name: 'Daily' })).toHaveCount(0);
  await manager.goto('/b/example-cement/balance-sheet/print');
  await expect(manager.getByRole('heading', { name: 'No access' })).toBeVisible();
});
