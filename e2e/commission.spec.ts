import { expect, test, type Browser, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  owner: ['owner@example.com', 'e2e-owner-pass'],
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

// Akij commission is owner-only (docs/API.md §10): just the amount received and the reason. No
// scheme, no target, no calculation. The fiscal-year total (July to June) reflects each entry.
test('owner records commission received with a reason and sees the fiscal-year total', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/commission?fiscalYear=2023');
  await expect(owner.getByText('No commission recorded yet')).toBeVisible();
  await expect(owner.getByText('scheme', { exact: false })).toHaveCount(0);

  await owner.getByRole('button', { name: 'Add commission' }).first().click();
  const dialog = owner.getByRole('dialog', { name: 'Add commission received' });
  // The reason is required.
  await dialog.getByLabel('Amount received (BDT)').fill('25000');
  await dialog.getByLabel('Date received').fill('2024-01-25');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(dialog.getByText('Write the reason for this commission.')).toBeVisible();
  await dialog.getByLabel('Reason').fill('Monthly target bonus');
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(owner.getByText('Created.')).toBeVisible();
  await expect(owner.getByText('Monthly target bonus')).toBeVisible();
  await expect(owner.getByText('৳25,000').first()).toBeVisible();
  await expect(owner.getByText('1 entry')).toBeVisible();
  // January 2024 falls in fiscal year 2023–24 (July 2023 to June 2024).
  await expect(owner.getByText('Total FY Commission')).toBeVisible();
  await expect(owner.getByLabel('Choose fiscal year')).toHaveValue('2023');

  // The monthly card follows its own month dropdown, July to June. A past fiscal year opens on
  // its last month, June, which holds nothing; January holds the entry.
  const months = owner.getByLabel('Choose month').locator('option');
  await expect(months.first()).toHaveText('July');
  await expect(months.last()).toHaveText('June');
  await expect(owner.getByLabel('Choose month')).toHaveValue('6');
  await owner.getByLabel('Choose month').selectOption('1');
  await expect(
    owner.locator('article', { hasText: 'Total Monthly Commission' }).getByText('৳25,000'),
  ).toBeVisible();

  // Correct it: only the amount changes.
  await owner
    .getByRole('button', { name: /Edit commission of/ })
    .first()
    .click();
  const edit = owner.getByRole('dialog', { name: 'Edit commission' });
  await edit.getByLabel('Amount received (BDT)').fill('30000');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(owner.getByText('Saved.')).toBeVisible();
  await expect(owner.getByText('৳30,000').first()).toBeVisible();

  // Its printed receipt: number, the amount in figures and in words, the signatures.
  await owner
    .getByRole('link', { name: /Print voucher COM-/ })
    .first()
    .click();
  await expect(owner.getByRole('heading', { name: 'Commission receipt' })).toBeVisible();
  await expect(owner.getByText('In words: Taka thirty thousand only')).toBeVisible();
  await expect(owner.getByText('Authorised signature')).toBeVisible();
});
