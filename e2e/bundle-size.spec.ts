import { expect, test } from '@playwright/test';

/**
 * How much JavaScript the dashboard may send (as transferred, compressed). It was 402 kB until a
 * chart library and a second copy of every translation were taken out; it is about 205 kB now. A
 * large package or a whole JSON file in a component shared by every page shows up here. Raise the
 * limit only for something worth the wait on a slow phone, with a line in DECISIONS.md.
 *
 * Raised to 260 for the offline translation namespace (1 KB/lang) and payroll sidebar entries.
 */
const MOST_KILOBYTES = 260;

test('the dashboard stays light', async ({ browser }) => {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  await page.goto('/login?next=%2Fb%2Fexample-cement');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === '/b/example-cement');

  // A new tab with an empty cache, so nothing the login page already loaded is left out.
  const fresh = await browser.newContext({ storageState: await context.storageState() });
  const dashboard = await fresh.newPage();
  const sizes: Promise<number>[] = [];
  dashboard.on('requestfinished', (request) => {
    if (request.resourceType() !== 'script') return;
    sizes.push(request.sizes().then((size) => size.responseBodySize));
  });
  await dashboard.goto('/b/example-cement');
  await expect(
    dashboard.getByRole('application', { name: 'Sales & Collection Overview' }),
  ).toBeVisible();
  await expect(dashboard.getByRole('application', { name: 'Commission Overview' })).toBeVisible();
  await dashboard.waitForLoadState('networkidle');

  const kilobytes = (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0) / 1000;
  expect(kilobytes).toBeGreaterThan(100);
  expect(kilobytes).toBeLessThan(MOST_KILOBYTES);
});
