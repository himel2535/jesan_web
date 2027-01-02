import { expect, test, type Page } from '@playwright/test';
import { pickOption } from './pick';

/**
 * How many requests a page may make to open. Every one costs a round trip, so the cards come in one
 * request and the list in another, side by side. A new request must be a conscious decision (raise
 * the limit with a reason), not an accident. Nothing may be asked twice.
 */
async function signIn(page: Page, next: string) {
  await page
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  // The device's background keeping of pages and lists (offline) is off here: these specs count requests.
  await page
    .context()
    .addInitScript(() => localStorage.setItem('jesan.offline.warmDelayMs', '3600000'));
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next);
  // Signing in already loads the page once; its last requests must not be counted.
  await page.waitForLoadState('networkidle');
}

/** The API calls and the pages fetched ahead while `path` is loaded afresh. */
async function requestsOf(page: Page) {
  const calls: string[] = [];
  const prefetched: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/v1/')) calls.push(`${url.pathname}${url.search}`);
    else if (url.searchParams.has('_rsc')) prefetched.push(url.pathname);
  });
  await page.reload();
  await page.waitForLoadState('networkidle');
  return { calls, prefetched };
}

const tile = (page: Page, label: string) =>
  page.locator('.dash-tile').filter({ has: page.getByText(label, { exact: true }) });

test('the Sales page: one request for the cards, one for the list', async ({ page }) => {
  await signIn(page, '/b/example-cement/sales');
  const { calls, prefetched } = await requestsOf(page);
  await expect(tile(page, 'Total Sales')).toBeVisible();

  const own = calls.filter((call) => call.startsWith('/api/v1/b/'));
  expect(own.filter((call) => !call.includes('change-requests')).sort()).toEqual([
    '/api/v1/b/example-cement/orders/summary',
    '/api/v1/b/example-cement/orders?page=1',
    // The salesman and territory filters' options (territory phase 3): small master-data lists,
    // asked for beside the list, never before it, and cached for 5 minutes.
    '/api/v1/b/example-cement/sr-assignments/salesmen',
    '/api/v1/b/example-cement/territory?active=all',
  ]);
  expect(new Set(calls).size).toBe(calls.length);
  expect(calls.length).toBeLessThanOrEqual(5);
  expect(prefetched).toEqual([]);
});

test('the Sales cards follow a new order at once, without a reload', async ({ page }) => {
  await signIn(page, '/b/example-cement/sales');
  const orders = async () => {
    const text = await tile(page, 'Total Orders').innerText();
    return Number(/\n(\d+)/.exec(text)?.[1]);
  };
  const before = await orders();
  await page.getByRole('link', { name: 'New order' }).click();
  await pickOption(page, 'Customer', 'Sample Store One', /C-00001/);
  await pickOption(page, 'Add a product', 'P-0003', /P-0003/);
  await page.getByLabel('Quantity (Bag)').fill('3');
  await page.getByLabel('Unit price').fill('570');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('The order was saved.')).toBeVisible();
  // Back by the sidebar: the browser keeps its cache, as it does for the owner.
  await page.getByRole('navigation').first().getByRole('link', { name: 'Sales' }).click();
  await expect.poll(orders).toBe(before + 1);
});

test('the Purchases page: cards and list come with the page, only the filter is asked for', async ({
  page,
}) => {
  await signIn(page, '/b/example-cement/purchases');
  const { calls, prefetched } = await requestsOf(page);
  await expect(tile(page, 'Total purchase amount')).toBeVisible();

  const own = calls.filter((call) => call.startsWith('/api/v1/b/'));
  expect(own.filter((call) => !call.includes('change-requests')).sort()).toEqual([
    // The names in the supplier filter. The server asks for the rest while it sends the page
    // (purchases/early-server.ts).
    '/api/v1/b/example-cement/suppliers?active=all&page=1&sort=name',
  ]);
  expect(new Set(calls).size).toBe(calls.length);
  expect(calls.length).toBeLessThanOrEqual(2);
  expect(prefetched).toEqual([]);
});

test('the Purchases cards follow a new purchase at once, without a reload', async ({ page }) => {
  await signIn(page, '/b/example-cement/purchases');
  const bags = async () => {
    const text = await tile(page, 'Total quantity').innerText();
    return Number(/\n([\d,]+)/.exec(text)?.[1]?.replaceAll(',', ''));
  };
  const before = await bags();
  await page.getByRole('link', { name: 'New purchase' }).click();
  await page.getByLabel('Supplier *').selectOption({ index: 1 });
  await pickOption(page, 'Add a product', 'P-0003', /P-0003/);
  await page.getByLabel('Quantity (Bag)').fill('7');
  await page.getByLabel('Unit price').fill('500');
  await page.getByLabel('Payment method').selectOption('cash');
  await page.getByRole('button', { name: 'Save purchase' }).click();
  await expect(page.getByText('Purchase saved.')).toBeVisible();
  await page.getByRole('navigation').first().getByRole('link', { name: 'Purchases' }).click();
  await expect.poll(bags).toBe(before + 7);
});

test('the Collections page: one request for the cards, one for the list with every due', async ({
  page,
}) => {
  await signIn(page, '/b/example-cement/collections');
  const { calls, prefetched } = await requestsOf(page);
  await expect(tile(page, 'Total Collection Amount')).toBeVisible();

  const own = calls.filter((call) => call.startsWith('/api/v1/b/'));
  expect(own.filter((call) => !call.includes('change-requests')).sort()).toEqual([
    // The methods in the filter.
    '/api/v1/b/example-cement/collection-methods',
    '/api/v1/b/example-cement/collections/summary',
    '/api/v1/b/example-cement/collections?page=1',
    // The salesman and territory filters' options (territory phase 3), as on the Sales page.
    '/api/v1/b/example-cement/sr-assignments/salesmen',
    '/api/v1/b/example-cement/territory?active=all',
  ]);
  expect(new Set(calls).size).toBe(calls.length);
  expect(calls.length).toBeLessThanOrEqual(7);
  expect(prefetched).toEqual([]);
});

test('the Capital and fund page: its figures come with the page, the browser asks for none', async ({
  page,
}) => {
  await signIn(page, '/b/example-cement/capital');
  const { calls, prefetched } = await requestsOf(page);
  await expect(tile(page, 'Net worth')).toContainText('৳');
  await expect(page.getByText('No loans between businesses yet.')).toBeVisible();

  // The server asks for the position and the loans while it sends the page (capital/early.ts).
  const own = calls.filter((call) => call.startsWith('/api/v1/b/'));
  expect(own.filter((call) => !call.includes('change-requests'))).toEqual([]);
  expect(new Set(calls).size).toBe(calls.length);
  expect(calls.length).toBeLessThanOrEqual(2);
  expect(prefetched).toEqual([]);
});

test('the Capital and fund page has the money that just came in on another page', async ({
  page,
}) => {
  await signIn(page, '/b/example-cement/capital');
  const holds = tile(page, 'Money the business holds');
  const taka = async () =>
    Number(/৳([\d,]+)/.exec(await holds.innerText())?.[1]?.replaceAll(',', ''));
  await expect(holds).toContainText('৳');
  const before = await taka();
  // Money this browser does not know of; only a new answer can show it.
  const api = '/api/v1/b/example-cement';
  const investor = await page.request.post(`${api}/investors`, { data: { name: 'Lane Investor' } });
  const entry = await page.request.post(`${api}/capital`, {
    data: {
      investorId: (await investor.json()).id,
      kind: 'investment',
      method: 'cash',
      amount: '700',
    },
  });
  expect(entry.status()).toBe(201);
  // A customer of its own: other tests check the ledgers of the seeded ones to the taka.
  const created = await page.request.post('/api/v1/b/example-cement/customers', {
    data: { nameEn: 'Lane Shop', phone: '01700000098', openingBalance: '5000' },
  });
  expect(created.status()).toBe(201);
  const menu = page.getByRole('navigation').first();
  await menu.getByRole('link', { name: 'Collections' }).click();
  await page.getByRole('link', { name: 'Take a collection' }).click();
  await pickOption(page, 'Customer', 'Lane Shop', /Lane Shop/);
  await page.getByLabel('Amount').fill('100');
  await page.getByLabel('Method').selectOption('cash');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('The collection was saved.')).toBeVisible();
  // Within seconds of the first look, so only the refresh list can make the page ask again.
  await menu.getByRole('link', { name: 'Capital & fund' }).click();
  await expect.poll(taka).toBe(before + 700);
  // Other tests count this business's capital.
  const undone = await page.request.post(`${api}/capital/${(await entry.json()).id}/void`, {
    data: { reason: 'Only for this test' },
  });
  expect(undone.status()).toBe(200);
});

test('the Collections cards and dues follow a new collection at once, without a reload', async ({
  page,
}) => {
  await signIn(page, '/b/example-cement/collections');
  // A customer of its own: other tests check the ledgers of the seeded ones to the taka.
  const created = await page.request.post('/api/v1/b/example-cement/customers', {
    data: { nameEn: 'Corner Shop', phone: '01700000099', openingBalance: '5000' },
  });
  expect(created.status()).toBe(201);
  const taka = (text: string) => Number(/৳([\d,]+)/.exec(text)?.[1]?.replaceAll(',', ''));
  const total = async () => taka(await tile(page, 'Total Collection Amount').innerText());
  const collect = async (amount: string) => {
    await page.getByRole('link', { name: 'Take a collection' }).click();
    await pickOption(page, 'Customer', 'Corner Shop', /Corner Shop/);
    await page.getByLabel('Amount').fill(amount);
    await page.getByLabel('Method').selectOption('cash');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('The collection was saved.')).toBeVisible();
    await page.getByRole('navigation').first().getByRole('link', { name: 'Collections' }).click();
    await expect(page.getByRole('columnheader', { name: 'Current due' })).toBeVisible();
  };
  const due = async () => {
    const row = page.getByRole('row').filter({ hasText: 'Corner Shop' }).first();
    return taka(await row.getByRole('cell').nth(5).innerText());
  };
  const before = await total();
  await collect('100');
  await expect.poll(total).toBe(before + 100);
  await expect.poll(due).toBe(4900);
  await collect('300');
  await expect.poll(total).toBe(before + 400);
  await expect.poll(due).toBe(4600);
});

test('the Balance sheet page: the sheet, its two lists and one line of totals', async ({
  page,
}) => {
  await signIn(page, '/b/example-cement/balance-sheet');
  const { calls, prefetched } = await requestsOf(page);
  await expect(tile(page, 'Total assets')).toBeVisible();
  await expect(page.getByText('Totals delivered and bought (paid or not)')).toBeVisible();

  const own = calls.filter((call) => call.startsWith('/api/v1/b/'));
  const what = own
    .filter((call) => !call.includes('change-requests'))
    .map((call) => {
      const url = new URL(call, 'http://localhost');
      return [url.pathname.split('/example-cement/')[1], url.searchParams.get('list')]
        .filter(Boolean)
        .join(' ');
    });
  expect(what.sort()).toEqual([
    'balance-sheet',
    'balance-sheet/totals',
    'balance-sheet/transactions in',
    'balance-sheet/transactions out',
  ]);
  expect(new Set(calls).size).toBe(calls.length);
  expect(calls.length).toBeLessThanOrEqual(6);
  expect(prefetched).toEqual([]);
});
