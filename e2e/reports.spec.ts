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

// The sidebar's "Reports" entry is gated by `reports.finance.view` (a separate, owner/finance-only
// nav stub for a future profit report — see docs/API.md and DECISIONS.md), so these pages
// are reached directly by URL here, same as a manager or accountant holding only `report.view`
// would reach them in production.

test('owner opens the sales report and switches groupBy', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/sales');
  await expect(owner.getByRole('heading', { name: 'Sales report' })).toBeVisible();
  const groupBy = owner.getByLabel('Group by');
  await expect(groupBy).toHaveValue('date');
  await groupBy.selectOption('customer');
  await expect(owner).toHaveURL(/groupBy=customer/);
  await expect(groupBy).toHaveValue('customer');
});

// Reports open on this month; the toggle switches to one day, any month (‹ › or the pickers), a
// fiscal year (1 July to today, or a whole past one) or custom dates, and keeps it in the URL.
test('owner switches the sales report period: day, month, fiscal year and custom dates', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/sales');
  const period = owner.getByRole('group', { name: 'Period' });
  await expect(period.getByRole('button', { name: 'Month' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await owner.getByRole('button', { name: 'Previous' }).click();
  await expect(owner).toHaveURL(/month=\d{4}-\d{2}/);
  await period.getByRole('button', { name: 'Fiscal year' }).click();
  await expect(owner).toHaveURL(/range=fiscalYear/);
  await expect(owner.getByText(/^1 Jul \d{4} – /)).toBeVisible();
  await period.getByRole('button', { name: 'Day' }).click();
  await expect(owner).toHaveURL(/range=day/);
  // A single day opens one line per delivery.
  await expect(owner.getByLabel('Group by')).toHaveValue('transaction');
  await period.getByRole('button', { name: 'Custom dates' }).click();
  await expect(owner).toHaveURL(/range=custom/);
  await owner.getByLabel('From').fill('2025-07-01');
  await expect(owner).toHaveURL(/from=2025-07-01/);
  await period.getByRole('button', { name: 'Month' }).click();
  await expect(owner).not.toHaveURL(/range=|from=/);
});

test('owner sees the dues report with the three aging columns', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/dues');
  await expect(owner.getByRole('heading', { name: 'Dues report' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: '0-7 days' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: '8-30 days' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: '30+ days' })).toBeVisible();
  // Seeded customers: C-00001 owes, C-00002 is in advance (both have a non-zero balance).
  const dueRow = owner.getByRole('row', { name: /C-00001/ });
  await expect(dueRow).toBeVisible();
  const advanceRow = owner.getByRole('row', { name: /C-00002/ });
  await expect(advanceRow).toBeVisible();
});

test('owner sees every KPI card and chart panel on the dashboard', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement');
  const main = owner.getByRole('main');
  await expect(main.getByRole('heading', { name: 'This Month', exact: true })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'Today', exact: true, level: 2 })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'This Fiscal Year (Jul – today)' })).toBeVisible();
  for (const name of [
    'Total Collection: open page',
    'Total Sales: open page',
    'Sales Quantity: open page',
    'Purchase Quantity: open page',
    "Today's Collection: open page",
    "Today's Sales: open page",
    "Today's Sales Qty: open page",
    "Today's Purchase Qty: open page",
    'Collection (fiscal year): open page',
    'Sales (fiscal year): open page',
    'Sales Qty (fiscal year): open page',
    'Purchase Qty (fiscal year): open page',
  ]) {
    await expect(main.getByRole('link', { name, exact: true })).toBeVisible();
  }
  await expect(main.getByText('Total Orders')).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'Example Cement' })).toHaveCount(0);

  for (const name of [
    'Sales & Collection Overview',
    'Commission Overview',
    'Key Information',
    'Financial Summary',
    'Monthly / Daily Summary',
    'Cash Flow Snapshot',
  ]) {
    await expect(main.getByRole('heading', { name })).toBeVisible();
  }
  // Net profit is a real figure now, not a placeholder.
  await expect(main.getByText('Total Net Profit')).toBeVisible();
  await expect(main.getByText(/Awaiting/i)).toHaveCount(0);
});

test('a KPI period pill changes only its own card and never navigates', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement');
  const main = owner.getByRole('main');
  const card = main.getByRole('link', { name: 'Total Collection: open page', exact: true });
  const before = await card.getAttribute('href');
  await main
    .getByRole('group', { name: 'Period for Total Collection' })
    .getByRole('button', { name: 'All Time' })
    .click();
  await expect(owner).toHaveURL(/\/b\/example-cement$/);
  await expect(card).not.toHaveAttribute('href', before ?? '');
  await expect(card).toHaveAttribute('href', /from=2000-01-01/);
});

test('Bengali and dark theme: the dashboard renders without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.context().addCookies([
    { name: 'NEXT_LOCALE', value: 'bn', url: 'http://localhost:3000' },
    { name: 'theme', value: 'dark', url: 'http://localhost:3000' },
  ]);
  const [email, password] = ACCOUNTS.owner;
  await page.goto('/login?next=%2Fb%2Fexample-cement');
  await page.getByLabel('ইমেইল বা ফোন').fill(email);
  await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'লগইন' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'এই মাস', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'আজ', exact: true, level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'এই অর্থবছর (জুলাই–আজ)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'আর্থিক সারসংক্ষেপ' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'নগদ প্রবাহ' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'প্রধান তথ্য' })).toBeVisible();
  expect(errors).toEqual([]);
});
