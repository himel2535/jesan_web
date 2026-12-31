import { expect, test, type Browser, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  owner: ['owner@example.com', 'e2e-owner-pass'],
  manager: ['manager@example.com', 'e2e-manager-pass'],
  salesman: ['salesman@example.com', 'e2e-salesman-pass'],
} as const;
const PRINT_LIMIT_URL = 'http://localhost:4000/api/v1/__test/print-limit';

async function as(
  browser: Browser,
  who: keyof typeof ACCOUNTS,
  next: string,
  { lang = 'en', theme = 'glass' }: { lang?: 'en' | 'bn'; theme?: 'glass' | 'night' } = {},
): Promise<Page> {
  const context = await browser.newContext();
  await context.addCookies([
    { name: 'NEXT_LOCALE', value: lang, url: 'http://localhost:3000' },
    { name: 'theme', value: theme, url: 'http://localhost:3000' },
  ]);
  const page = await context.newPage();
  const [email, password] = ACCOUNTS[who];
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.locator('input[autocomplete="username"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: lang === 'bn' ? 'লগইন' : 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next.split('?')[0]);
  return page;
}

const REPORTS = [
  ['sales', 'Sales report'],
  ['collections', 'Collections report'],
  ['dues', 'Dues report'],
  ['stock', 'Stock report'],
  ['stock-movements', 'Stock movements'],
  ['expenses', 'Expenses report'],
  ['fiscal-year', 'Yearly update'],
  ['purchases', 'Purchase report'],
  ['commission', 'Commission report'],
  ['combined', 'Combined report'],
] as const;

test('the reports page offers the new reports by permission', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports');
  const reports = owner.getByRole('navigation', { name: 'Reports' }).last();
  for (const name of ['Combined report', 'Purchases', 'Commission']) {
    await expect(reports.getByRole('link', { name })).toBeVisible();
  }
  const manager = await as(browser, 'manager', '/b/example-cement/reports');
  const managerReports = manager.getByRole('navigation', { name: 'Reports' }).last();
  await expect(managerReports.getByRole('link', { name: 'Purchases' })).toBeVisible();
  await expect(managerReports.getByRole('link', { name: 'Commission' })).toHaveCount(0);
});

test('every report opens its printable sheet, and the screen parts stay off paper', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/sales');
  for (const [path, title] of REPORTS) {
    await owner.goto(`/b/example-cement/reports/${path}`);
    await owner.getByRole('link', { name: 'Print this report' }).click();
    await owner.waitForURL(new RegExp(`/reports/${path}/print`));
    const sheet = owner.locator('#main article');
    await expect(sheet.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(sheet.getByText('Approved by')).toBeVisible();
    await expect(sheet.getByText('Example Owner')).toBeVisible();
  }

  await owner.emulateMedia({ media: 'print' });
  await expect(owner.getByRole('button', { name: 'Print' })).toBeHidden();
  await expect(owner.getByRole('link', { name: 'Back to the report' })).toBeHidden();
  await expect(owner.locator('#main article')).toBeVisible();
});

test('the combined report by day, by the previous month and by fiscal year', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/combined?range=day');
  await expect(owner.getByRole('heading', { name: 'Combined report' })).toBeVisible();
  await expect(owner.getByText('Every record of the period')).toBeVisible();
  await expect(owner.getByRole('heading', { name: 'Deliveries (sales)' })).toBeVisible();
  // The owner sees profit, the profit-to-cash bridge and cash; every part comes from
  // the API, not from the page.
  await expect(owner.getByRole('heading', { name: 'Profit and cash, side by side' })).toBeVisible();
  await expect(owner.getByRole('heading', { name: /From profit to cash/ })).toBeVisible();
  await expect(owner.getByText('Net cash flow').first()).toBeVisible();
  await expect(owner.getByText('− Sold on credit')).toBeVisible();
  await expect(owner.getByText('− Stock built up')).toBeVisible();
  // The standalone cost-of-goods-sold tile is gone; its figure lives in the gross note.
  await expect(owner.getByText('Cost of goods sold', { exact: true })).toHaveCount(0);
  await expect(owner.getByRole('heading', { name: 'Cash and bank' })).toBeVisible();

  const period = owner.getByRole('group', { name: 'Period' });
  await period.getByRole('button', { name: 'Month' }).click();
  await owner.getByRole('button', { name: 'Previous' }).click();
  await expect(owner).toHaveURL(/month=\d{4}-\d{2}/);
  await expect(owner.getByText('One row per day')).toBeVisible();
  await expect(owner.getByRole('heading', { name: 'Day by day' })).toBeVisible();

  await period.getByRole('button', { name: 'Fiscal year' }).click();
  await expect(owner).toHaveURL(/range=fiscalYear/);
  await expect(owner.getByText('One row per month')).toBeVisible();
  await owner.getByRole('link', { name: 'Print this report' }).click();
  await owner.waitForURL(/\/reports\/combined\/print\?range=fiscalYear/);
  await expect(owner.getByRole('table', { name: 'Month by month' })).toBeVisible();
});

test('a manager sees no profit or commission, and a salesman no report at all', async ({
  browser,
}) => {
  const manager = await as(browser, 'manager', '/b/example-cement/reports/combined');
  await expect(manager.getByRole('heading', { name: 'Summary' })).toBeVisible();
  await expect(manager.getByText('Supplier due at the end')).toBeVisible();
  await expect(manager.getByRole('heading', { name: 'Profit' })).toHaveCount(0);
  await manager.goto('/b/example-cement/reports/commission/print');
  await expect(manager.getByRole('heading', { name: 'No access' })).toBeVisible();

  const salesman = await as(browser, 'salesman', '/b/example-cement/sales');
  await salesman.goto('/b/example-cement/reports/combined/print');
  await expect(salesman.getByRole('heading', { name: 'No access' })).toBeVisible();
});

test('a report too long for one print says so with the numbers', async ({ browser, request }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/stock');
  await request.post(PRINT_LIMIT_URL, { data: { limit: 1 } });
  try {
    await owner.goto('/b/example-cement/reports/stock/print');
    await expect(
      owner.getByText(/This report has \d+ rows, more than the 1 one print can hold/),
    ).toBeVisible();
    await expect(owner.getByRole('button', { name: 'Print' })).toHaveCount(0);
  } finally {
    await request.post(PRINT_LIMIT_URL, { data: { limit: 2000 } });
  }
});

test('Bengali and night theme: the printed reports render without errors', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/combined/print', {
    lang: 'bn',
    theme: 'night',
  });
  const errors: string[] = [];
  owner.on('pageerror', (e) => errors.push(e.message));
  await expect(owner.getByRole('heading', { level: 1, name: 'সম্মিলিত রিপোর্ট' })).toBeVisible();
  await owner.goto('/b/example-cement/reports/sales/print?range=fiscalYear');
  await expect(owner.locator('#main article')).toBeVisible();
  await expect(owner.getByRole('button', { name: 'প্রিন্ট' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('wide sheets fit their paper: no column runs past the sheet edge', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/dues/print');
  await owner.emulateMedia({ media: 'print' });
  for (const path of [
    'dues/print',
    'fiscal-year/print?fiscalYear=2024',
    'combined/print?range=fiscalYear',
  ]) {
    await owner.goto(`/b/example-cement/reports/${path}`);
    const sheet = owner.locator('#main article');
    await expect(sheet.locator('table').first()).toBeVisible();
    // Printed across the page (A4 landscape), and every table inside the sheet's own width.
    await expect(sheet).toHaveClass(/print-wide/);
    const overflow = await sheet.evaluate((article) => {
      const edge = article.getBoundingClientRect().right + 1;
      return [...article.querySelectorAll('table')].flatMap((table) =>
        [...table.querySelectorAll('th, td')]
          .filter((cell) => cell.getBoundingClientRect().right > edge)
          .map((cell) => cell.textContent),
      );
    });
    expect(overflow, path).toEqual([]);
  }
});

test('the combined report opens with KPI cards that compare with the period before', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/combined?range=month');
  const sales = owner.getByRole('article', { name: 'Sales' });
  await expect(sales).toBeVisible();
  await expect(sales).toContainText('৳');
  await expect(owner.getByRole('article', { name: 'Customer due at the end' })).toBeVisible();
  // The totals row of the day table sits on the pastel band.
  const total = owner.getByRole('row', { name: /^Total/ }).first();
  await expect(total).toBeVisible();
  // No amount on the page carries paisa.
  await expect(owner.locator('#main')).not.toContainText(/৳[\d,]+\.\d/);
});

test('Bengali and night theme: the report screens render without errors', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/combined', {
    lang: 'bn',
    theme: 'night',
  });
  const errors: string[] = [];
  owner.on('pageerror', (e) => errors.push(e.message));
  await expect(owner.getByRole('heading', { level: 1, name: 'সম্মিলিত রিপোর্ট' })).toBeVisible();
  for (const path of ['sales', 'dues', 'fiscal-year', 'stock']) {
    await owner.goto(`/b/example-cement/reports/${path}`);
    await expect(owner.locator('#main h1')).toBeVisible();
    await expect(owner.locator('#main article').first()).toBeVisible();
  }
  expect(errors).toEqual([]);
});
