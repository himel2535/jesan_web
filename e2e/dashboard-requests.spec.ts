import { expect, test } from '@playwright/test';

/**
 * The dashboard asks the API for its figures from the browser (the page itself is sent without
 * waiting for them, so the cards appear first and the numbers fill in), and it does so in ONE
 * two requests (`dashboard/overview`, a cheap half and a heavy half, so the cheap figures never wait) instead of a dozen. Every request costs a round trip and a slot of
 * the API's connection pool, so this fixes how many there are: today the two overview halves, the unit names
 * and the approvals badge. A new query on this page must be a conscious decision (raise the limit
 * with a reason), not an accident. Nothing may be asked twice, and no figure on its own.
 */
const MOST_REQUESTS = 5;

test('the dashboard asks for each figure once, and for no more than it needs', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  // The device's background keeping of pages and lists (offline) is off here: these specs count requests.
  await page
    .context()
    .addInitScript(() => localStorage.setItem('jesan.offline.warmDelayMs', '3600000'));
  await page.goto('/login?next=%2Fb%2Fexample-cement');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === '/b/example-cement');
  // Signing in already loads the dashboard once. Let that load finish, or its last requests are
  // counted together with the reload's and every figure seems to be asked for twice.
  await page.waitForLoadState('networkidle');

  const calls: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/v1/')) calls.push(`${url.pathname}${url.search}`);
  });
  await page.reload();
  await expect(
    page.getByRole('main').getByRole('heading', { name: 'This Month', exact: true }),
  ).toBeVisible();
  await page.waitForLoadState('networkidle');

  expect(new Set(calls).size).toBe(calls.length);
  expect(
    calls.filter((call) => /dashboard\/(kpis|finance-summary|monthly-series|cashbook)/.test(call)),
  ).toEqual([]);
  expect(calls.length).toBeLessThanOrEqual(MOST_REQUESTS);
});
