import { expect, test } from '@playwright/test';

// The owner adds a bank account; a payment by bank then goes through it (docs/API.md §14-ঙ).
test('owner adds a bank account and pays through it', async ({ browser }) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await page.goto('/login?next=%2Fb%2Fexample-cement%2Fbank-accounts');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === '/b/example-cement/bank-accounts');

  await page.getByRole('button', { name: 'Add account' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add account' });
  await dialog.getByLabel('Bank name').fill('Example Bank');
  await dialog.getByLabel('Branch name').fill('Main');
  await dialog.getByLabel('Account number').fill('1122334455');
  await dialog.getByLabel('Account name').fill('Example Traders');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('1122334455')).toBeVisible();

  await page.goto('/b/example-cement/expenses/new');
  await page.getByLabel('Method').selectOption('bank');
  await expect(page.getByLabel('Account', { exact: true })).toContainText('Example Bank ••4455');

  // The advance on a new order asks for the account too.
  await page.goto('/b/example-cement/sales/new');
  await page.getByRole('checkbox', { name: 'Take an advance now' }).check();
  await page.getByLabel('Method').selectOption('bank');
  await expect(page.getByLabel('Account', { exact: true })).toContainText('Example Bank ••4455');
});
