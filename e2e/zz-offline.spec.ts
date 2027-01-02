import { expect, test, type Page } from '@playwright/test';
import { pickOption } from './pick';

/**
 * The file name puts it last: it writes orders, collections and a delivery into the shared mock
 * data, which the earlier specs read as they found it.
 *
 * A device with no connection (DECISIONS.md, "PWA offline"): pages and lists were kept while
 * online, the business opens from its card, orders and collections are saved on the device and
 * go to the API, once, when the connection is back.
 */

// The other specs run with the service worker blocked (playwright.config.ts); this one needs it.
test.use({ serviceWorkers: 'allow' });

async function signIn(page: Page, warmDelayMs = '300') {
  await page.addInitScript(
    (delay) => localStorage.setItem('jesan.offline.warmDelayMs', delay),
    warmDelayMs,
  );
  await page.goto('/login?next=%2F');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === '/');
}

/** The pages the warm-up keeps for this business (src/core/offline/warm-pages.ts). */
const WANTED_PAGES = [
  '/',
  ...[
    '',
    '/sales',
    '/sales/new',
    '/collections',
    '/collections/new',
    '/deliveries',
    '/deliveries/new',
    '/customers',
    '/products',
    '/outbox',
  ].map((page) => `/b/example-cement${page}`),
];

/** Wait until the worker holds every one of those pages and the device holds the lists. */
async function waitUntilKept(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(async (wanted) => {
          const kept = await caches.open('jesan-v4-pages').then((c) => c.keys());
          const have = new Set(kept.map((r) => new URL(r.url).pathname));
          // Never open a database the app has not made yet: that would make an empty one.
          const known = (await indexedDB.databases()).some((d) => d.name === 'jesan-offline');
          if (!known) return false;
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const open = indexedDB.open('jesan-offline');
            open.onsuccess = () => resolve(open.result);
            open.onerror = () => reject(open.error);
          });
          if (!db.objectStoreNames.contains('reference-data')) {
            db.close();
            return false;
          }
          const lists = await new Promise<number>((resolve) => {
            const req = db.transaction('reference-data').objectStore('reference-data').count();
            req.onsuccess = () => resolve(req.result);
          });
          db.close();
          if (!wanted.every((path) => have.has(path)) || lists < 6) return false;
          // The scripts come after the pages: done when the count stops growing.
          const count = () =>
            caches.open('jesan-v4-assets').then((c) => c.keys().then((k) => k.length));
          const before = await count();
          await new Promise((resolve) => setTimeout(resolve, 1500));
          return before > 0 && before === (await count());
        }, WANTED_PAGES),
      { timeout: 30_000 },
    )
    .toBe(true);
}

test('no connection: open the business, save an order and a collection, send them on return', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await waitUntilKept(page);

  await context.setOffline(true);

  // The Enterprise page opens, and its business card opens the business.
  await page.goto('/');
  await page.locator('a[href="/b/example-cement"]').first().click();
  await expect(page).toHaveURL(/\/b\/example-cement$/);
  await expect(page.getByRole('link', { name: 'Sales' }).first()).toBeVisible();

  // An order: the customer and product lists come from the device, search included.
  await page.goto('/b/example-cement/sales/new');
  await pickOption(page, 'Customer', 'Sample Store One', /C-00001/);
  await pickOption(page, 'Add a product', 'OPC 02', /P-0002/);
  await page.getByLabel('Quantity (Bag)').fill('7');
  await page.getByLabel('Unit price').fill('600');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/sales\?saved=queued/);
  await expect(page.getByText('Saved offline — will sync when online')).toBeVisible();

  // A collection.
  await page.goto('/b/example-cement/collections/new');
  await pickOption(page, 'Customer', 'Advance Shop', /C-00002/);
  await page.getByLabel('Amount').fill('4321');
  await page.getByLabel('Method').selectOption('cash');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/collections\?saved=queued/);

  // A collection that names the order just saved on this device (it has no server id yet).
  await page.goto('/b/example-cement/collections/new');
  await pickOption(page, 'Customer', 'Sample Store One', /C-00001/);
  await page.getByLabel('Amount').fill('1000');
  await page.getByLabel('Method').selectOption('cash');
  const against = page.getByLabel('Against which order');
  const queuedOrder = await against
    .locator('option', { hasText: 'Order waiting to be sent' })
    .getAttribute('value');
  await against.selectOption(queuedOrder!);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/collections\?saved=queued/);

  // All three wait in the outbox, with who they are for.
  await page.goto('/b/example-cement/outbox');
  const rows = page.locator('div.rounded-xl');
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: 'Advance Shop' })).toContainText('৳4,321');
  await expect(rows.filter({ hasText: '৳4,200' })).toContainText('Sample Store One');
  await expect(rows.filter({ hasText: '৳1,000' })).toContainText('Sample Store One');
  await expect(rows.filter({ hasText: 'Queued' })).toHaveCount(3);

  // The connection returns: each goes to the API once, the order before the collection naming it.
  await context.setOffline(false);
  await expect(rows.filter({ hasText: 'Synced' })).toHaveCount(3, { timeout: 30_000 });

  await page.goto('/b/example-cement/sales');
  await expect(page.getByRole('row', { name: /Sample Store One/ }).first()).toBeVisible();
  await page.goto('/b/example-cement/collections');
  await expect(page.getByRole('row', { name: /Advance Shop/ }).first()).toContainText('4,321');
  await expect(page.getByRole('row', { name: /Sample Store One/ }).first()).toContainText('1,000');
  await context.close();
});

/** Online: stock and an order; then the device keeps that order without anyone opening it. */
async function orderKeptOnDevice(page: Page): Promise<string> {
  await page.goto('/b/example-cement/purchases/new');
  await page.getByLabel('Supplier *').selectOption({ index: 1 });
  await pickOption(page, 'Add a product', 'OPC 04', /P-0004/);
  await page.getByLabel('Quantity (Bag)').fill('30');
  await page.getByLabel('Unit price').fill('500');
  await page.getByLabel('Payment method').selectOption('cash');
  await page.getByRole('button', { name: 'Save purchase' }).click();
  await expect(page.getByText('Purchase saved.')).toBeVisible();

  await page.goto('/b/example-cement/sales/new');
  await pickOption(page, 'Customer', 'Sample Store One', /C-00001/);
  await pickOption(page, 'Add a product', 'OPC 04', /P-0004/);
  await page.getByLabel('Quantity (Bag)').fill('12');
  await page.getByLabel('Unit price').fill('600');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('The order was saved.')).toBeVisible();
  const orderId = page.url().split('/sales/')[1]!.split('?')[0]!;
  // Saving an order keeps the open orders on the device again a moment later (see the engine):
  // nothing here opens the order or its delivery page.
  await expect
    .poll(
      () =>
        page.evaluate(
          (id) =>
            new Promise<boolean>((resolve) => {
              const open = indexedDB.open('jesan-offline');
              open.onsuccess = () => {
                const db = open.result;
                const get = db.transaction('reference-data').objectStore('reference-data').getAll();
                get.onsuccess = () => {
                  db.close();
                  const kept = get.result.find((e) => e.entity === 'order-details');
                  resolve(Boolean(kept?.data.some((o: { id: string }) => o.id === id)));
                };
              };
            }),
          orderId,
        ),
      { timeout: 20_000 },
    )
    .toBe(true);
  // The order's own page is opened once while online (as a salesman would), so it is kept too.
  await page.reload();
  await waitUntilKept(page);
  return orderId;
}

test('a delivery is saved with no connection on an order the device never opened, then sent', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  const orderId = await orderKeptOnDevice(page);

  await context.setOffline(true);
  await page.goto(`/b/example-cement/deliveries/new?orderId=${orderId}`);
  await page.getByLabel('Quantity (Bag)').fill('5');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/deliveries\?saved=queued/);

  await page.goto('/b/example-cement/outbox');
  const rows = page.locator('div.rounded-xl');
  await expect(rows.filter({ hasText: 'Sample Store One' })).toContainText('Queued');

  await context.setOffline(false);
  await expect(rows.filter({ hasText: 'Synced' })).toHaveCount(1, { timeout: 30_000 });
  await page.goto('/b/example-cement/deliveries');
  await expect(page.getByRole('row', { name: /Sample Store One/ }).first()).toBeVisible();
  await context.close();
});

test('with no connection: sales list, the order, Deliver, save, as a salesman taps it', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  const orderId = await orderKeptOnDevice(page);

  await context.setOffline(true);
  await page.goto('/b/example-cement/sales');
  await page.getByRole('link', { name: /ORD-/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`/sales/${orderId}`));
  await page.getByRole('link', { name: 'Deliver', exact: true }).click();
  await expect(page).toHaveURL(/\/deliveries\/new\?orderId=/);
  await page.getByLabel('Quantity (Bag)').fill('2');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/deliveries\?saved=queued/);

  await context.setOffline(false);
  await page.goto('/b/example-cement/outbox');
  await expect(page.locator('div.rounded-xl').filter({ hasText: 'Synced' })).toHaveCount(1, {
    timeout: 30_000,
  });
  await context.close();
});

test('with no connection: an order, then its delivery and collection, all sent in order on return', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await orderKeptOnDevice(page); // stock, and the lists on the device

  await context.setOffline(true);
  await page.goto('/b/example-cement/sales/new');
  await pickOption(page, 'Customer', 'Advance Shop', /C-00002/);
  await pickOption(page, 'Add a product', 'OPC 04', /P-0004/);
  await page.getByLabel('Quantity (Bag)').fill('8');
  await page.getByLabel('Unit price').fill('700');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/sales\?saved=queued/);

  // From the outbox: deliver what was just ordered, though the server has never heard of it.
  await page.goto('/b/example-cement/outbox');
  await page.getByRole('link', { name: 'Deliver this order' }).click();
  await expect(page.getByText('Waiting to be sent')).toBeVisible();
  await page.getByLabel('Quantity (Bag)').fill('6');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/deliveries\?saved=queued/);

  await page.goto('/b/example-cement/collections/new');
  await pickOption(page, 'Customer', 'Advance Shop', /C-00002/);
  await page.getByLabel('Amount').fill('2000');
  await page.getByLabel('Method').selectOption('cash');
  const against = page.getByLabel('Against which order');
  await against.selectOption(
    (await against
      .locator('option', { hasText: 'Order waiting to be sent' })
      .getAttribute('value'))!,
  );
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/collections\?saved=queued/);

  await page.goto('/b/example-cement/outbox');
  const rows = page.locator('div.rounded-xl');
  await expect(rows.filter({ hasText: 'Queued' })).toHaveCount(3);

  await context.setOffline(false);
  await expect(rows.filter({ hasText: 'Synced' })).toHaveCount(3, { timeout: 30_000 });
  await page.goto('/b/example-cement/deliveries');
  await expect(page.getByRole('row', { name: /Advance Shop/ }).first()).toBeVisible();
  await context.close();
});

test('a page the device has not kept yet says so, instead of showing a broken one', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  // The warm-up has not run yet: a salesman who went offline right after signing in.
  await signIn(page, '600000');
  await page.getByText('Example Cement').first().click();
  await page.waitForURL(/\/b\/example-cement$/);

  await context.setOffline(true);
  await page.goto('/b/example-cement/sales/new');
  await expect(page.getByText('This page is not saved on this device yet')).toBeVisible();
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
  await context.close();
});

test('the pages are kept again when the worker lost them, though the last keeping was recent', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await waitUntilKept(page);

  await page.evaluate(async () => {
    for (const name of await caches.keys()) {
      if (name.endsWith('-pages')) await caches.delete(name);
    }
  });
  await page.reload();
  await waitUntilKept(page);

  await context.setOffline(true);
  await page.goto('/b/example-cement/sales/new');
  await expect(page.getByLabel('Customer *')).toBeVisible();
  await context.close();
});

test('an order saved with no connection shows in the sales list, and a collection can be taken on it', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await waitUntilKept(page);
  // The device says when it is ready, so a salesman knows it is safe to go offline.
  await expect(page.getByText('Ready for offline work')).toBeVisible();

  await context.setOffline(true);
  await page.goto('/b/example-cement/sales/new');
  await pickOption(page, 'Customer', 'Advance Shop', /C-00002/);
  await pickOption(page, 'Add a product', 'OPC 04', /P-0004/);
  await page.getByLabel('Quantity (Bag)').fill('4');
  await page.getByLabel('Unit price').fill('650');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/sales\?saved=queued/);

  // Not "No orders yet": the order just taken is there, marked as not sent.
  await expect(page.getByText('Not sent yet')).toBeVisible();
  await expect(page.getByText('No orders yet')).toHaveCount(0);
  await page.getByRole('link', { name: 'Collect payment' }).click();
  await expect(page).toHaveURL(/\/collections\/new\?customerId=.*orderId=outbox/);
  await expect(page.getByLabel('Against which order')).toContainText('Order waiting to be sent');
  await context.close();
});

test('a collection and a delivery saved with no connection are listed as not sent, not a blank page', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await orderKeptOnDevice(page);

  await context.setOffline(true);
  await page.goto('/b/example-cement/collections/new');
  await pickOption(page, 'Customer', 'Sample Store One', /C-00001/);
  await page.getByLabel('Amount').fill('1500');
  await page.getByLabel('Method').selectOption('cash');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/collections\?saved=queued/);
  await expect(page.getByText('Not sent yet')).toBeVisible();
  await expect(page.getByText('Sample Store One')).toBeVisible();
  await expect(page.getByText('the list of sent records cannot be shown now')).toBeVisible();

  await page.goto('/b/example-cement/sales');
  await page.getByRole('link', { name: /ORD-/ }).first().click();
  await page.getByRole('link', { name: 'Deliver', exact: true }).click();
  await page.getByLabel('Quantity (Bag)').fill('1');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page).toHaveURL(/\/deliveries\?saved=queued/);
  await expect(page.getByText('Not sent yet')).toBeVisible();
  await expect(page.getByText('the list of sent records cannot be shown now')).toBeVisible();
  await context.close();
});

test('a product added while online is in the product list with no connection', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await waitUntilKept(page);

  await page.goto('/b/example-cement/products/new');
  await page.getByLabel('Category').selectOption({ label: 'OPC' });
  await page.getByLabel('Name (English)').fill('AAA Offline Fresh Product');
  await page.getByLabel('Name (Bangla)').fill('নতুন অফলাইন পণ্য');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { name: 'AAA Offline Fresh Product' })).toBeVisible();
  // The copy on the device is refreshed shortly after the list is invalidated.
  await page.waitForTimeout(5000);

  await context.setOffline(true);
  await page.goto('/b/example-cement/products');
  await expect(page.getByText('AAA Offline Fresh Product').first()).toBeVisible();
  await context.close();
});

test('a script asked for with a deployment id (?dpl=, as on Vercel) is found on the device', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await waitUntilKept(page);

  const script = await page.evaluate(async () => {
    const kept = await caches.open('jesan-v4-assets').then((c) => c.keys());
    return kept.map((r) => new URL(r.url).pathname).find((p) => p.endsWith('.js')) ?? null;
  });
  expect(script).not.toBeNull();
  await context.setOffline(true);
  const status = await page.evaluate(
    async (path) => (await fetch(`${path}?dpl=dpl_test123`)).status,
    script!,
  );
  expect(status).toBe(200);
  await context.close();
});

test('every script that a kept script loads later is kept too (no "Failed to load chunk")', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await waitUntilKept(page);

  const missing = await page.evaluate(async () => {
    const cache = await caches.open('jesan-v4-assets');
    const held = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
    const absent = new Set<string>();
    for (const request of await cache.keys()) {
      const path = new URL(request.url).pathname;
      if (!path.endsWith('.js')) continue;
      const text = await (await cache.match(request))!.text();
      for (const m of text.matchAll(/static\/(?:immutable\/)?chunks\/[A-Za-z0-9_\-./~]+?\.js/g)) {
        if (!held.has('/_next/' + m[0])) absent.add(m[0]);
      }
    }
    return [...absent];
  });
  expect(missing).toEqual([]);
  await context.close();
});

test('an order page never opened on this device opens from the kept order page, not the list', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await waitUntilKept(page);

  // One order page opened while online is the template for every other order's page.
  const kept = '3f2b8a40-5c1d-4e6a-9b7f-0a1b2c3d4e5f';
  const other = '9d4c1e72-8a35-4b60-a1f9-5e2d7c3b6a08';
  await page.goto(`/b/example-cement/sales/${kept}`);
  await context.setOffline(true);
  const response = await page.goto(`/b/example-cement/sales/${other}`);
  const html = await response!.text();
  expect(html).toContain(other);
  expect(html).not.toContain(kept);
  expect(html).not.toContain('This page is not saved on this device yet');
  await context.close();
});

test('signing out removes the saved pages and lists from the device', async ({ browser }) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await signIn(page);
  await waitUntilKept(page);

  await page.getByRole('button', { name: 'User menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL(/\/login/);

  // Nothing of the signed-in user stays: no business page, no API answer.
  const kept = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) urls.push(request.url);
    }
    return urls.filter((u) => u.includes('/b/') || u.includes('/api/v1/'));
  });
  expect(kept).toEqual([]);
  await context.close();
});
