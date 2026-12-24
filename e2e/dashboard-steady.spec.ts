import { expect, test } from '@playwright/test';

/**
 * The dashboard does not move sideways when its figures arrive. Playwright hides scrollbars by
 * default, and a scrollbar that came with the data was exactly what pushed the cards 15px to the
 * left, so this file (and only this one) runs with real ones.
 */
test.use({
  launchOptions: {
    ignoreDefaultArgs: ['--hide-scrollbars'],
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
  },
});

const DELAY_URL = 'http://localhost:4000/api/v1/__test/delay';

// Never leave the shared mock API slow for the other specs.
test.afterEach(async ({ request }) => void (await request.post(DELAY_URL, { data: { ms: 0 } })));

for (const theme of ['glass', 'night', 'light'] as const) {
  test(`${theme}: no card or panel moves sideways when the data arrives`, async ({
    page,
    request,
  }) => {
    await page.context().addCookies([
      { name: 'NEXT_LOCALE', value: 'bn', url: 'http://localhost:3000' },
      { name: 'theme', value: theme, url: 'http://localhost:3000' },
    ]);
    // With a purchase target set, the Credit Total panel is at its fullest, and only once it is known.
    await page.route('**/dashboard/overview?*', async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      if (json.settings) json.settings.monthlyPurchaseTargetBags = 20000;
      await route.fulfill({ response, json });
    });
    await page.goto('/login?next=%2Fb%2Fexample-cement');
    await page.locator('input').first().fill('owner@example.com');
    await page.locator('input[type="password"]').fill('e2e-owner-pass');
    await page.locator('button[type="submit"]').click();
    await page.waitForURL((url) => url.pathname === '/b/example-cement');

    await request.post(DELAY_URL, { data: { ms: 500, paths: ['/b/'] } });
    // The last box of the first row and the one in the last panel: the right edge of the page.
    const edges = () =>
      page.evaluate(() =>
        ['.dash-kpi-row article:last-child', '[aria-labelledby="dash-credit-total"] li'].map(
          (selector) => {
            const rect = document.querySelector(selector)?.getBoundingClientRect();
            return rect ? [Math.round(rect.left), Math.round(rect.right)] : null;
          },
        ),
      );
    const target = page.locator('[aria-labelledby="dash-credit-total"] [role="progressbar"]');

    // 896 and 900: where the whole dashboard only just fits, or only just does not.
    for (const height of [789, 896, 900]) {
      await page.setViewportSize({ width: 1440, height });
      await page.goto('/b/example-cement');
      await expect(page.locator('.dash-figure-wait').first()).toBeVisible();
      const before = await edges();
      await expect(target).toBeVisible();
      await expect(page.locator('.dash-scope .animate-pulse')).toHaveCount(0);
      expect(before).not.toContain(null);
      expect(await edges(), `1440x${height}`).toEqual(before);
    }
  });
}
