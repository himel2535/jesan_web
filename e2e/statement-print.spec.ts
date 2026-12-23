import { expect, test, type Browser, type Page } from '@playwright/test';

/** Test-only account of e2e/mock-api.mjs (no real password). */
async function owner(browser: Browser, next: string): Promise<Page> {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next.split('?')[0]);
  return page;
}

test('owner prints a customer statement, a list and the cash book', async ({ browser }) => {
  const page = await owner(browser, '/b/example-cement/customers/cu1');
  await page.getByRole('link', { name: 'Print statement' }).click();
  await expect(page).toHaveURL(/\/customers\/cu1\/ledger\/print$/);
  await expect(page.getByRole('heading', { name: 'Customer statement' })).toBeVisible();
  await expect(page.getByText('Sample Store One')).toBeVisible();
  await expect(page.getByText('Party signature')).toBeVisible();

  await page.goto('/b/example-cement/collections');
  await page.getByRole('link', { name: 'Print', exact: true }).first().click();
  await expect(page).toHaveURL(/\/collections\/print$/);
  await expect(page.getByRole('heading', { name: 'Collections' })).toBeVisible();
  await expect(page.getByText('All dates').first()).toBeVisible();

  await page.goto('/b/example-cement/cashbook/print');
  await expect(page.getByRole('heading', { name: 'Cash book' })).toBeVisible();

  await page.goto('/b/example-cement/suppliers/s1/ledger/print');
  await expect(page.getByRole('heading', { name: 'Supplier statement' })).toBeVisible();
});

test('owner reads the investment report and prints a customer report by name', async ({
  browser,
}) => {
  const page = await owner(browser, '/b/example-cement/reports/investment');
  await expect(page.getByRole('heading', { name: 'Investment report' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sample Investor (INV-001)' })).toBeVisible();
  await page.getByRole('link', { name: 'Print this report' }).click();
  await expect(page).toHaveURL(/\/reports\/investment\/print$/);
  await expect(page.getByText('Sample Investor (INV-001)')).toBeVisible();

  await page.goto('/b/example-cement/reports/statements');
  await page.getByRole('searchbox', { name: 'Find a customer' }).fill('Sample Store One');
  await page.getByRole('button', { name: /Sample Store One/ }).click();
  await expect(page.getByRole('heading', { name: 'Sample Store One' })).toBeVisible();
  await expect(page.getByText('Credit limit').first()).toBeVisible();
  await page.getByRole('button', { name: 'This fiscal year' }).click();
  await expect(page).toHaveURL(/from=/);
  await page.getByRole('link', { name: 'Print statement of Sample Store One' }).click();
  await expect(page.getByRole('heading', { name: 'Customer statement' })).toBeVisible();
});

test('the supplier tab shows what we owe one supplier', async ({ browser }) => {
  const page = await owner(browser, '/b/example-cement/reports/statements');
  await page.getByRole('button', { name: 'Supplier', exact: true }).click();
  await page.getByRole('list').getByRole('button').first().click();
  await expect(page.getByText('We owe now').first()).toBeVisible();
});
