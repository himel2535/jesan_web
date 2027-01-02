import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';

/**
 * The loading contract (docs/plans/loading-fix.md): a navigation shows at most ONE skeleton, in
 * the shape of the page that follows, the shell never flickers, and paging or filtering a list
 * dims the rows instead of clearing them.
 *
 * The failure guarded against is a sequence, not an overlap: a route `loading.tsx` showed three
 * cards and the page then replaced them with its own shape, so one click changed the shape twice.
 *
 * The mock API is slowed down for this spec, otherwise every phase is over before a single sample
 * can see it. GET /auth/me has to be slow too — that is what a page's server part waits for — and
 * it does not forward test cookies, hence the mock API's own `__test/delay`.
 */
const SLOW_MS = 400;
const DELAY_URL = 'http://localhost:4000/api/v1/__test/delay';

const setDelay = (request: APIRequestContext, ms: number) =>
  request.post(DELAY_URL, { data: { ms } });

async function signedIn(browser: Browser, next: string): Promise<Page> {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  // The device's background keeping of pages and lists (offline) is off here: these specs count requests.
  await page
    .context()
    .addInitScript(() => localStorage.setItem('jesan.offline.warmDelayMs', '3600000'));
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next);
  return page;
}

/** What the page looks like right now: busy regions, skeleton blocks, rows and dimming. */
const snapshot = (page: Page) =>
  page.evaluate(() => {
    const busy = [...document.querySelectorAll('[aria-busy="true"]')];
    return {
      // "13" is one list skeleton; "13+10" or two samples "13" then "10" mean two shapes.
      shape: busy.map((el) => el.querySelectorAll('.animate-pulse').length).join('+'),
      pulses: document.querySelectorAll('.animate-pulse').length,
      rows: document.querySelectorAll('tr').length,
      dimmed: document.querySelectorAll('.opacity-60').length,
      outsideMain: document.querySelectorAll('[aria-busy="true"]:not(main *)').length,
      sidebar: document.querySelectorAll('nav a[href$="/b/example-cement"]').length,
    };
  });

/** Samples a navigation from the click until `until` holds, or the budget runs out. */
async function trace(page: Page, click: Promise<unknown>, until: (s: Snapshot) => boolean) {
  const samples: Snapshot[] = [];
  for (let i = 0; i < 60; i += 1) {
    const sample = await snapshot(page);
    samples.push(sample);
    if (until(sample)) break;
    await page.waitForTimeout(25);
  }
  await click;
  return samples;
}
/** A `layout-shift` entry; TypeScript's DOM types do not know it. */
interface Shift {
  value: number;
}
type Snapshot = Awaited<ReturnType<typeof snapshot>>;

const shapesIn = (samples: Snapshot[]) => [...new Set(samples.map((s) => s.shape))].filter(Boolean);

test.describe('loading states', () => {
  // Never leave the shared mock API slow for the other specs.
  test.afterEach(async ({ request }) => void (await setDelay(request, 0)));

  test('one skeleton per navigation, and the shell never goes away', async ({
    browser,
    request,
  }) => {
    const page = await signedIn(browser, '/b/example-cement/sales');
    await setDelay(request, SLOW_MS);

    for (const [link, heading] of [
      [/^Products & categories$/, 'Products'],
      [/^Stock$/, 'Stock'],
      [/^Customers$/, 'Customers'],
      // Anchored at the start only: the link's name also carries the pending-approvals count.
      [/^Approvals/, 'Approvals'],
    ] as const) {
      const samples = await trace(
        page,
        page.getByRole('link', { name: link }).click(),
        (s) => s.rows > 1,
      );
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();

      // At most one shape: zero when hovering the link already warmed the list.
      expect(
        shapesIn(samples),
        `${heading} changed skeleton shape more than once`,
      ).not.toHaveLength(2);
      expect(shapesIn(samples).length).toBeLessThanOrEqual(1);
      // The shell is outside the swapped content: it must be there in every single sample.
      for (const sample of samples) {
        expect(sample.sidebar).toBeGreaterThan(0);
        expect(sample.outsideMain).toBe(0);
      }
    }
  });

  test('a page with nothing warmed shows exactly one skeleton, the list shape', async ({
    browser,
    request,
  }) => {
    // Opened straight from the URL: no hover, so nothing is in the cache yet.
    await setDelay(request, SLOW_MS);
    const page = await signedIn(browser, '/b/example-cement/products');
    const samples = await trace(page, Promise.resolve(), (s) => s.rows > 1);

    // One shape, and it is the list skeleton: a toolbar and ten rows (3 + 10 blocks).
    expect(shapesIn(samples)).toEqual(['13']);
  });

  /**
   * The other half of "fast": hovering a sidebar link warms that page's first list query, so the
   * click itself needs no request at all and the page opens with its rows already there.
   */
  test('hovering a sidebar link warms its list, so the click asks for nothing', async ({
    browser,
  }) => {
    const page = await signedIn(browser, '/b/example-cement/sales');
    await page.waitForTimeout(300); // let the page settle, so only our requests are counted

    const asked: string[] = [];
    page.on('request', (r) => {
      const url = new URL(r.url());
      if (url.pathname.startsWith('/api/v1/')) asked.push(url.pathname + url.search);
    });

    const link = page.getByRole('link', { name: 'Customers', exact: true });
    await link.hover();
    await expect.poll(() => asked).toContain('/api/v1/b/example-cement/customers?page=1');

    asked.length = 0;
    await link.click();
    await expect(page.getByRole('row').nth(1)).toBeVisible();
    // The customer list itself is served from the hover-warmed cache: the heavy, paginated list
    // is never re-fetched. The only requests the page may make are its filters' options — small
    // master-data lists (areas, the territory tree, salesmen), cached after their first load.
    expect(
      asked.filter((u) => u.startsWith('/api/v1/b/example-cement/customers?')),
      'the list should be served from the cache',
    ).toEqual([]);
    const filterOptions =
      /^\/api\/v1\/b\/example-cement\/(customer-areas|territory|sr-assignments\/salesmen)\b/;
    for (const u of asked)
      expect(u, "only the filters' options may be fetched").toMatch(filterOptions);
  });

  /**
   * The frame a page draws while it waits is as tall as what follows, so nothing jumps when the
   * figures land. Measured as the browser does (Cumulative Layout Shift; under 0.1 is good).
   */
  for (const [name, viewport] of [
    ['a phone', { width: 390, height: 844 }],
    ['a desktop', { width: 1440, height: 900 }],
  ] as const) {
    test(`the balance sheet and the capital page do not jump on ${name}`, async ({
      browser,
      request,
    }) => {
      const page = await signedIn(browser, '/b/example-cement/sales');
      await page.setViewportSize(viewport);
      await page.addInitScript(() => {
        const shifts: number[] = [];
        Object.assign(window, { shifts });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) shifts.push((entry as unknown as Shift).value);
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await setDelay(request, SLOW_MS);
      for (const [path, label] of [
        ['balance-sheet', 'Total assets'],
        ['capital', 'Net worth'],
      ] as const) {
        // Looked at from the first byte: the figures may be there before the page has "loaded".
        await page.goto(`/b/example-cement/${path}`, { waitUntil: 'commit' });
        // The labels are there before the figures...
        await expect(page.getByText(label, { exact: true })).toBeVisible();
        await expect(page.locator('main [aria-busy="true"]').first()).toBeVisible();
        // ...and the figures land without moving them.
        await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
        await expect(page.locator('main .animate-pulse')).toHaveCount(0);
        const shifts = await page.evaluate(
          () => (window as unknown as { shifts: number[] }).shifts,
        );
        expect(
          shifts.reduce((sum, shift) => sum + shift, 0),
          path,
        ).toBeLessThan(0.05);
      }
    });
  }

  /**
   * The Purchases page is read before its JavaScript has run: the cards' labels, figures and the
   * rows are in the page's own HTML, for the filters in the address, in the layout of the screen.
   */
  for (const [name, viewport, rows, hidden] of [
    ['a phone', { width: 390, height: 844 }, 'main li', 'main tbody tr'],
    ['a desktop', { width: 1440, height: 900 }, 'main tbody tr', 'main li'],
  ] as const) {
    test(`the purchases page is there without JavaScript and does not jump on ${name}`, async ({
      browser,
      request,
    }) => {
      const page = await signedIn(browser, '/b/example-cement/purchases');
      const input = {
        supplierId: (await (await page.request.get('/api/v1/b/example-cement/suppliers')).json())
          .items[0].id,
        paymentMethod: 'cash',
        items: [
          {
            productId: (await (await page.request.get('/api/v1/b/example-cement/products')).json())
              .items[2].id,
            quantity: '1',
            unitPrice: '500',
          },
        ],
      };
      const bought = await page.request.post('/api/v1/b/example-cement/purchases', {
        data: input,
        headers: { 'Idempotency-Key': crypto.randomUUID() },
      });
      expect(bought.status()).toBe(201);
      const { code } = await bought.json();
      await page.setViewportSize(viewport);
      await setDelay(request, SLOW_MS);

      // No script file arrives: what is on screen is what the server sent.
      await page.route('**/*.js*', (route) => route.abort());
      await page.goto('/b/example-cement/purchases', { waitUntil: 'commit' });
      await expect(page.locator(rows).filter({ hasText: code })).toBeVisible();
      await expect(
        page.locator('.dash-tile:visible').filter({ hasText: /This month's purchases৳/ }),
      ).toBeVisible();
      // Only this screen's layout: the other one is in the HTML too, but hidden.
      await expect(page.locator(hidden).filter({ hasText: code })).toBeHidden();
      await page.unroute('**/*.js*');
      // A server and a browser that draw different things (a hydration error) end up here.
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));

      // With its JavaScript, and suppliers whose names are longer than the filter is wide.
      await page.route('**/suppliers?*', async (route) => {
        const response = await route.fetch();
        const json = await response.json();
        for (const item of json.items) item.nameEn = `A supplier with quite a long name ${item.id}`;
        await route.fulfill({ response, json });
      });
      await page.addInitScript(() => {
        const shifts: number[] = [];
        Object.assign(window, { shifts });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) shifts.push((entry as unknown as Shift).value);
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto('/b/example-cement/purchases', { waitUntil: 'commit' });
      await expect(page.locator('option', { hasText: 'quite a long name' }).first()).toBeAttached();
      await expect(page.locator('main .animate-pulse')).toHaveCount(0);
      const shifts = await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts);
      expect(shifts.reduce((sum, shift) => sum + shift, 0)).toBeLessThan(0.05);
      expect(errors).toEqual([]);

      // Leave the shared mock API as the other specs expect it.
      await setDelay(request, 0);
      const { id } = await bought.json();
      await page.request.post(`/api/v1/b/example-cement/purchases/${id}/void`, {
        data: { reason: 'Only for this test' },
      });
    });
  }

  test('paging dims the rows instead of clearing them', async ({ browser, request }) => {
    const page = await signedIn(browser, '/b/example-cement/products');
    await expect(page.getByRole('row').nth(1)).toBeVisible();
    const before = (await snapshot(page)).rows;
    expect(before).toBeGreaterThan(2);

    await setDelay(request, SLOW_MS);
    const samples = await trace(
      page,
      page.getByRole('link', { name: 'Page 2' }).click(),
      (s) => s.rows > 1 && s.rows < before,
    );

    // No skeleton at any point, the rows never vanish, and the stale ones are dimmed meanwhile.
    expect(samples.every((s) => s.pulses === 0)).toBe(true);
    expect(samples.every((s) => s.rows >= 2)).toBe(true);
    expect(samples.some((s) => s.dimmed > 0)).toBe(true);
    await expect(page.getByText('Showing 11–12 of 12')).toBeVisible();
  });
});
