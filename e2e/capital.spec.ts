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

test('owner records capital → the fund and cash book count it → voids it', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/capital');
  await expect(owner.getByText('Fund control')).toBeVisible();

  await owner.goto('/b/example-cement/capital/entries/new');
  await owner.getByLabel('Amount').fill('250000');
  await owner.getByRole('button', { name: 'Save' }).click();
  await expect(owner.getByText('The capital entry was saved.')).toBeVisible();
  await expect(owner.getByText('৳2,50,000').first()).toBeVisible();

  await owner.goto('/b/example-cement/capital');
  await expect(owner.getByText('৳2,50,000').first()).toBeVisible();

  await owner.goto('/b/example-cement/cashbook');
  await expect(owner.getByTestId('cash-book-financing')).toContainText('৳2,50,000');

  await owner.goto('/b/example-cement/capital/entries');
  await owner
    .getByRole('link', { name: /CAP-\d+/ })
    .first()
    .click();
  await owner.getByRole('button', { name: 'More' }).click();
  await owner.getByRole('menuitem', { name: 'Void' }).click();
  const dialog = owner.getByRole('dialog');
  await dialog.getByLabel('Reason for the change').fill('Entered by mistake');
  await dialog.getByRole('button', { name: 'Void the entry' }).click();
  await expect(owner.getByText('This record is void')).toBeVisible();

  await owner.goto('/b/example-cement/cashbook');
  await expect(owner.getByTestId('cash-book-financing')).toHaveCount(0);
});

test('a manager has no capital menu and a direct visit is refused', async ({ browser }) => {
  const manager = await as(browser, 'manager', '/b/example-cement/expenses');
  await expect(manager.getByRole('link', { name: 'Capital & fund' })).toHaveCount(0);
  await manager.goto('/b/example-cement/capital');
  await expect(manager.getByText('Capital & fund', { exact: true })).toHaveCount(0);
});
