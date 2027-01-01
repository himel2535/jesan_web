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

test('pay one person a part of their salary, then cancel it', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/salary-payments/new');
  await owner.getByLabel('Employee').selectOption({ label: 'Rahim Uddin' });
  await owner.getByLabel('Method').selectOption({ label: 'Cash' });
  // Part of the salary: the form does not force the agreed amount.
  await owner.getByLabel('Amount').fill('20000');
  await owner.getByRole('button', { name: 'Save' }).click();

  await expect(owner.getByRole('heading', { name: 'Rahim Uddin' })).toBeVisible();
  await expect(owner.getByText('The salary payment was saved.')).toBeVisible();
  await expect(owner.getByText('৳20,000').first()).toBeVisible();
  await expect(owner.getByText(/already in the cash book/)).toBeVisible();

  await clickMore(owner, 'Cancel this payment');
  const dialog = owner.getByRole('dialog');
  await dialog.getByLabel('Reason for the change').fill('Paid twice by mistake');
  await dialog.getByRole('button', { name: 'Cancel this payment' }).click();
  await expect(owner.getByText('The payment was cancelled.')).toBeVisible();
  await expect(owner.getByText('Paid twice by mistake')).toBeVisible();
});

test('from a person page straight to paying them', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/employees/em1');
  // The menu item is a link, not a button: open the menu, then follow it.
  await owner.getByRole('button', { name: /^(More|আরও)$/ }).click();
  await owner.getByRole('link', { name: 'Pay a salary', exact: true }).click();
  await expect(owner.getByRole('heading', { name: 'Pay a salary' })).toBeVisible();
  // The person is already chosen, so only the amount and the method are left.
  await expect(owner.getByLabel('Employee')).toHaveValue('em1');
});

test('the monthly run pays everyone in one go, each on their own amount', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/salary-payments/run');
  await expect(owner.getByRole('cell', { name: 'Rahim Uddin' })).toBeVisible();
  await expect(owner.getByRole('cell', { name: 'Shahana Begum' })).toBeVisible();

  // Two people by name, so an earlier spec's extra person cannot change the count.
  await owner.getByRole('checkbox', { name: 'Pay Rahim Uddin' }).check();
  await owner.getByRole('checkbox', { name: 'Pay Shahana Begum' }).check();
  // Each line starts at what is left and may be lowered: pay as the owner likes.
  await owner.getByLabel('Amount for Shahana Begum').fill('18000');
  await owner.getByLabel('Method').selectOption({ label: 'Cash' });
  await owner.getByRole('button', { name: /^Pay the 2 chosen$/ }).click();
  await owner.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(owner.getByText('The salaries were paid.')).toBeVisible();

  // What is left falls by what was paid; the figures are the API's own.
  await owner.goto('/b/example-cement/salary-payments');
  await expect(owner.getByRole('cell', { name: '৳18,000' })).toBeVisible();
  await expect(owner.getByRole('cell', { name: '৳50,000' })).toBeVisible();
});

test('a manager may pay but not cancel, and the chart shows the month', async ({ browser }) => {
  const manager = await as(browser, 'manager', '/b/example-cement/salary-payments/new');
  await manager.getByLabel('Employee').selectOption({ label: 'Rahim Uddin' });
  await manager.getByLabel('Method').selectOption({ label: 'Cash' });
  await manager.getByLabel('Amount').fill('5000');
  await manager.getByRole('button', { name: 'Save' }).click();
  await expect(manager.getByText('The salary payment was saved.')).toBeVisible();

  // No salary.payment.void: no dead button, a correction request instead.
  await manager.getByRole('button', { name: /^(More|আরও)$/ }).click();
  await expect(manager.getByRole('button', { name: 'Cancel this payment' })).toHaveCount(0);
  await manager.keyboard.press('Escape');

  await manager.goto('/b/example-cement/salary-payments');
  await expect(manager.getByRole('heading', { name: 'Salary by month' })).toBeVisible();
});
