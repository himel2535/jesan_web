import { expect, test, type Browser, type Page } from '@playwright/test';
import { clickMore } from './more-menu';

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

  // Every entry names an investor: add one right in the form, then record the money in their name.
  await owner.goto('/b/example-cement/capital/entries/new');
  await owner.getByRole('button', { name: 'Add a new investor' }).click();
  await owner.getByLabel('Name', { exact: true }).fill('Rahim Uddin');
  await owner.getByRole('button', { name: 'Add investor' }).click();
  await expect(owner.getByLabel('Investor', { exact: true })).toHaveValue(/.+/);
  await expect(owner.getByRole('option', { name: /Rahim Uddin/ })).toBeAttached();
  await owner.getByLabel('Amount').fill('250000');
  await owner.getByRole('button', { name: 'Save' }).click();
  await expect(owner.getByText('The capital entry was saved.')).toBeVisible();
  await expect(owner.getByText('৳2,50,000').first()).toBeVisible();

  await owner.goto('/b/example-cement/capital');
  await expect(owner.getByText('৳2,50,000').first()).toBeVisible();

  // The investor list counts it: once, ৳2,50,000, in Rahim's name.
  await owner.goto('/b/example-cement/capital/investors');
  const row = owner.getByRole('row', { name: /Rahim Uddin/ });
  await expect(row).toContainText('INV-0001');
  await expect(row).toContainText('৳2,50,000');

  await owner.goto('/b/example-cement/cashbook');
  await expect(owner.getByTestId('cash-book-financing')).toContainText('৳2,50,000');

  await owner.goto('/b/example-cement/capital/entries');
  await owner
    .getByRole('link', { name: /CAP-\d+/ })
    .first()
    .click();
  await clickMore(owner, 'Void');
  await owner.getByLabel('Reason for the change').fill('Entered by mistake');
  await owner.getByRole('button', { name: 'Void the entry' }).click();
  await expect(owner.getByText('The capital entry was voided.')).toBeVisible();
  await expect(owner.getByText('This record is void')).toBeVisible();

  // A voided entry no longer counts toward the investor.
  await owner.goto('/b/example-cement/capital/investors');
  await expect(owner.getByRole('row', { name: /Rahim Uddin/ })).not.toContainText('৳2,50,000');

  await owner.goto('/b/example-cement/cashbook');
  await expect(owner.getByTestId('cash-book-financing')).toHaveCount(0);
});

test('a manager has no capital menu and a direct visit is refused', async ({ browser }) => {
  const manager = await as(browser, 'manager', '/b/example-cement/expenses');
  await expect(manager.getByRole('link', { name: 'Capital & fund' })).toHaveCount(0);
  await manager.goto('/b/example-cement/capital');
  await expect(manager.getByText('Capital & fund', { exact: true })).toHaveCount(0);
});
