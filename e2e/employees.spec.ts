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

test('two people on the same designation, each on their own salary', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/employees');
  await expect(owner.getByText('On the books', { exact: true })).toBeVisible();
  // Both are Managers, on different amounts: the designation carries no money.
  await expect(owner.getByRole('cell', { name: '৳50,000' })).toBeVisible();
  await expect(owner.getByRole('cell', { name: '৳38,000' })).toBeVisible();
  await expect(owner.getByText('A month of salary')).toBeVisible();
  await expect(owner.getByText('৳88,000').first()).toBeVisible();
});

test('add a person, then set a new salary and see what it was before', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/employees');
  await owner.getByRole('link', { name: 'Add an employee' }).click();
  await expect(owner.getByRole('heading', { name: 'Add an employee' })).toBeVisible();
  await owner.getByLabel('Name').fill('Nasima Akter');
  await owner.getByLabel('Designation').selectOption({ label: 'Driver' });
  await owner.getByLabel('Monthly salary').fill('21000');
  await owner.getByRole('button', { name: 'Create' }).click();
  await expect(owner.getByRole('heading', { name: 'Nasima Akter' })).toBeVisible();
  await expect(owner.getByText('৳21,000').first()).toBeVisible();

  // A raise: the amount is free, a reason is required, and the old amount is kept.
  await clickMore(owner, 'Set the salary');
  const dialog = owner.getByRole('dialog');
  await dialog.getByLabel('Monthly salary').fill('23500');
  await dialog.getByLabel('Reason for the change').fill('Took on the second route');
  await dialog.getByRole('button', { name: 'Save the salary' }).click();
  await expect(owner.getByText('The salary was saved.')).toBeVisible();

  // ৳21,000 shows twice now, as the new amount's "was" and the first line's own figure.
  await expect(owner.getByRole('cell', { name: '৳21,000' }).first()).toBeVisible();
  await expect(owner.getByRole('cell', { name: 'Took on the second route' })).toBeVisible();
  await expect(owner.getByText('The amount started on')).toBeVisible();
});

test('a manager sees the pay but cannot set it; a designation carries no money', async ({
  browser,
}) => {
  const manager = await as(browser, 'manager', '/b/example-cement/employees');
  await expect(manager.getByRole('cell', { name: '৳50,000' })).toBeVisible();
  await manager.getByRole('link', { name: 'Rahim Uddin' }).first().click();
  await expect(manager.getByRole('heading', { name: 'Rahim Uddin' })).toBeVisible();
  await expect(manager.getByText('Salary history')).toBeVisible();
  // No employee.salary.edit: the item is not in the menu, not a dead button.
  await manager.getByRole('button', { name: /^(More|আরও)$/ }).click();
  await expect(manager.getByRole('button', { name: 'Set the salary' })).toHaveCount(0);
  await manager.keyboard.press('Escape');

  await manager.goto('/b/example-cement/employees/designations');
  await expect(manager.getByRole('cell', { name: 'Manager' })).toBeVisible();
  await expect(manager.getByText('Monthly salary')).toHaveCount(0);
});

test('the salary kind cannot be used in the expense form', async ({ browser }) => {
  const manager = await as(browser, 'manager', '/b/example-cement/expenses/new');
  const types = manager.getByLabel('Expense type');
  await expect(types.locator('option')).not.toHaveCount(0);
  const kinds = await types.locator('option').allTextContents();
  expect(kinds).not.toContain('Salary');
  expect(kinds).toContain('Rent');
});
