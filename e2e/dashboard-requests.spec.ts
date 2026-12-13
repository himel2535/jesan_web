import { expect, test } from '@playwright/test';

/**
 * The dashboard's first requests are made on the server (prefetchDashboard) and travel with the
 * page, so the browser itself should ask for almost nothing after it loads. This guards against a
 * query being added to the page without also being prefetched, which would put a new round trip
 * (and a waterfall behind the JavaScript) back on the first paint.
 */
test('the dashboard comes with its data: the browser asks for almost nothing itself', async ({
  browser,
}) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await page.goto('/login?next=%2Fb%2Fexample-cement');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === '/b/example-cement');

  const calls: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/v1/')) calls.push(url.pathname.replace('/api/v1', ''));
  });
  await page.reload();
  await expect(
    page.getByRole('main').getByRole('heading', { name: 'This Month', exact: true }),
  ).toBeVisible();
  await page.waitForLoadState('networkidle');

  // Allowed: the sidebar's approvals badge. Nothing of the dashboard's own data.
  const dashboardCalls = calls.filter((path) => /\/(dashboard|product-units)\b/.test(path));
  expect(dashboardCalls).toEqual([]);
  expect(calls.length).toBeLessThanOrEqual(3);
});
