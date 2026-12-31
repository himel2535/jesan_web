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

/**
 * One purchase and one delivery of two products today, through the mock API with the owner's
 * session, so the line reports have rows whatever ran before. Products and a customer no other
 * spec counts on, done once per run.
 */
let seeded = false;
async function buyAndDeliver(page: Page) {
  if (seeded) return;
  seeded = true;
  const api = '/api/v1/b/example-cement';
  const post = async (path: string, data: object) => {
    const response = await page.request.post(`${api}/${path}`, { data });
    expect(response.ok()).toBe(true);
    return response.json() as Promise<{ id: string; items: { id: string }[] }>;
  };
  await post('purchases', {
    items: [
      { productId: 'p9', quantity: '100', unitPrice: '500' },
      { productId: 'p10', quantity: '50', unitPrice: '520' },
    ],
  });
  const customer = await post('customers', { nameEn: 'Report Lines Shop', phone: '01799900001' });
  const order = await post('orders', {
    customerId: customer.id,
    deliveryWindow: 'today',
    items: [
      { productId: 'p9', quantity: '10', unitPrice: '600' },
      { productId: 'p10', quantity: '5', unitPrice: '650' },
    ],
  });
  await post('deliveries', {
    orderId: order.id,
    items: order.items.map((item) => ({ orderItemId: item.id, quantity: '1' })),
  });
}

// The sidebar's "Reports" entry is gated by `reports.finance.view` (a separate, owner/finance-only
// nav stub for a future profit report — see docs/API.md and DECISIONS.md), so these pages
// are reached directly by URL here, same as a manager or accountant holding only `report.view`
// would reach them in production.

test('owner opens the sales report on each delivery line and switches groupBy', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/sales');
  await buyAndDeliver(owner);
  await owner.reload();
  await expect(owner.getByRole('heading', { name: 'Sales report' })).toBeVisible();
  const groupBy = owner.getByLabel('Group by');
  // Every report opens on one line per record ("Each delivery"), with product and unit price.
  await expect(groupBy).toHaveValue('transaction');
  await expect(owner.getByRole('columnheader', { name: 'Unit price' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: 'Product' })).toBeVisible();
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
  await period.getByRole('button', { name: 'All time' }).click();
  await expect(owner).toHaveURL(/range=all/);
  await expect(owner.getByText(/^All time \(to /)).toBeVisible();
  await period.getByRole('button', { name: 'Month' }).click();
  await expect(owner).not.toHaveURL(/range=|from=/);
});

test('the purchase report lists each product line with its unit price, no supplier', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/purchases');
  await buyAndDeliver(owner);
  await owner.goto('/b/example-cement/reports/purchases?range=all');
  await expect(owner.getByRole('heading', { name: 'Purchase report' })).toBeVisible();
  await expect(owner.getByLabel('Group by')).toHaveValue('transaction');
  await expect(owner.getByRole('columnheader', { name: 'Unit price' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: 'Product' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: 'Supplier' })).toHaveCount(0);
});

test('owner sees the dues report with the three aging columns', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/reports/dues');
  await expect(owner.getByRole('heading', { name: 'Dues report' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: '0-7 days' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: '8-30 days' })).toBeVisible();
  await expect(owner.getByRole('columnheader', { name: '30+ days' })).toBeVisible();
  // Due and advance only: the balance column is gone.
  await expect(owner.getByRole('columnheader', { name: 'Balance' })).toHaveCount(0);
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
  // Today and fiscal cards share short titles (section heading disambiguates).
  // Monthly cards keep their longer "Total …" / "… Quantity" names.
  for (const name of [
    'Total Sales: open page',
    'Sales Quantity: open page',
    'Purchase Quantity: open page',
    'Total Collection: open page',
  ]) {
    await expect(main.getByRole('link', { name, exact: true })).toBeVisible();
  }
  // Today and fiscal rows each have 4 cards with short names; we check at least one per row.
  const today = main.getByRole('region', { name: 'Today', exact: true });
  await expect(
    today.getByRole('link', { name: 'Collection: open page', exact: true }),
  ).toBeVisible();
  await expect(today.getByRole('link', { name: 'Sales: open page', exact: true })).toBeVisible();
  const fiscal = main.getByRole('region', { name: /Fiscal Year/ });
  await expect(
    fiscal.getByRole('link', { name: 'Collection: open page', exact: true }),
  ).toBeVisible();
  await expect(fiscal.getByRole('link', { name: 'Sales: open page', exact: true })).toBeVisible();
  await expect(main.getByText('Total Orders')).toHaveCount(0);
  await expect(main.getByRole('heading', { name: 'Example Cement' })).toHaveCount(0);

  for (const name of [
    'Sales & Collection Overview',
    'Commission Overview',
    'Key Information',
    'Financial Summary',
    'Monthly / Daily Summary',
    'Credit Total',
  ]) {
    await expect(main.getByRole('heading', { name })).toBeVisible();
  }
  // Net profit is a real figure now, not a placeholder, and it stands beside the cash
  // figure from the Accounts page in its own pastel card, so neither reads as the other.
  await expect(main.getByText('Net profit')).toBeVisible();
  await expect(main.getByText('Net cash flow')).toBeVisible();
  await expect(main.getByText(/Awaiting/i)).toHaveCount(0);
  await expect(
    main.getByRole('region', { name: 'Key Information' }).getByText('Cash in Hand'),
  ).toBeVisible();
  const credit = main.getByRole('region', { name: 'Credit Total' });
  await expect(credit.getByText('Customer Credit')).toBeVisible();
  await expect(credit.getByText('Supplier Credit')).toBeVisible();
  await expect(main.getByText('Monthly Commission')).toHaveCount(0);
});

test('no KPI card has period pills or dropdowns', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement');
  const main = owner.getByRole('main');
  await expect(
    main.getByRole('link', { name: 'Total Collection: open page', exact: true }),
  ).toBeVisible();
  for (const section of [/^Today$/, 'This Month', /Fiscal Year/]) {
    const region = main.getByRole('region', { name: section });
    await expect(region.getByRole('combobox')).toHaveCount(0);
    await expect(region.getByRole('button', { name: 'All Time' })).toHaveCount(0);
  }
});

test('Bengali and night theme: the dashboard renders without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.context().addCookies([
    { name: 'NEXT_LOCALE', value: 'bn', url: 'http://localhost:3000' },
    { name: 'theme', value: 'night', url: 'http://localhost:3000' },
  ]);
  const [email, password] = ACCOUNTS.owner;
  await page.goto('/login?next=%2Fb%2Fexample-cement');
  await page.getByLabel('ইমেইল বা ফোন').fill(email);
  await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'লগইন' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  await expect(page.getByRole('heading', { name: 'এই মাস', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'আজ', exact: true, level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'এই অর্থবছর (জুলাই–আজ)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'আর্থিক সারসংক্ষেপ' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'মোট ক্রেডিট' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'প্রধান তথ্য' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a window over a typed Opening Balance month shows it as its own row, adding up to the total', async ({
  browser,
}) => {
  // The mock seeds July 2024 as a typed month (an earlier spec may edit its figures); no delivery
  // is that old, so the opening row alone makes the total.
  const page = await as(
    browser,
    'owner',
    '/b/example-cement/reports/sales?groupBy=date&from=2024-07-01&to=2024-07-31',
  );
  const opening = page.getByRole('row', { name: /Opening Balance/ });
  await expect(opening).toBeVisible();
  const amount = (await opening.textContent())?.match(/৳[\d,]+/)?.[0];
  expect(amount).toBeTruthy();
  await expect(page.getByRole('row', { name: /Total/ })).toContainText(amount!);
  await page.context().close();
});
