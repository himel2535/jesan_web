import { expect, test, type Page } from '@playwright/test';

/** Test-only account of e2e/mock-api.mjs (no real password). */
const OWNER = ['owner@example.com', 'e2e-owner-pass'] as const;

async function openDashboard(page: Page, theme: 'glass' | 'light' = 'glass') {
  await page.context().addCookies([
    { name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' },
    { name: 'theme', value: theme, url: 'http://localhost:3000' },
  ]);
  await page.goto('/login?next=%2Fb%2Fexample-cement');
  await page.getByLabel('Email or phone').fill(OWNER[0]);
  await page.getByLabel('Password', { exact: true }).fill(OWNER[1]);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === '/b/example-cement');
  await expect(page.getByRole('main').getByRole('link').first()).toBeVisible();
}

async function shoot(page: Page, name: string) {
  const dir = process.env['DD_SHOT_DIR'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

const box = async (locator: ReturnType<Page['locator']>) => {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error('not visible');
  return rect;
};

test('desktop: title and figure are centred in KPI cards', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openDashboard(page, 'light');
  await shoot(page, 'kpi-desktop');
  const card = page.getByRole('main').locator('article', { hasText: 'Total Collection' }).first();
  const cardBox = await box(card);
  const centre = cardBox.x + cardBox.width / 2;

  const title = card.getByText('Total Collection', { exact: true });
  const titleBox = await box(title);
  expect(Math.abs(titleBox.x + titleBox.width / 2 - centre)).toBeLessThan(3);
  const amount = card.locator('p.tabular-nums').first();
  const amountBox = await box(amount);
  expect(Math.abs(amountBox.x + amountBox.width / 2 - centre)).toBeLessThan(3);
  expect(amountBox.y).toBeGreaterThan(titleBox.y + titleBox.height);
});

for (const width of [768, 1366, 1440, 1672]) {
  test(`glass, ${width}px: title over figure on one left edge, clear of icon and arrow`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 941 });
    await openDashboard(page);
    // The longest title: on one line it leaves the figure free.
    const card = page.getByRole('main').locator('article', { hasText: 'Purchase Quantity' });
    const title = await box(card.getByText('Purchase Quantity', { exact: true }));
    const figure = await box(card.locator('.dash-figure'));
    const disc = await box(card.locator('.dash-disc'));
    expect(Math.abs(title.x - figure.x)).toBeLessThan(2);
    expect(title.height).toBeLessThan(24);
    expect(figure.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
    expect(figure.x).toBeGreaterThan(disc.x + disc.width);
    expect(title.x + title.width).toBeLessThanOrEqual((await box(card.locator('.dash-go'))).x);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('mobile: the page does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDashboard(page);
  await shoot(page, 'kpi-mobile');
  const card = page.getByRole('main').locator('article', { hasText: 'Total Collection' }).first();
  const title = await box(card.getByText('Total Collection', { exact: true }));
  const figure = await box(card.locator('.dash-figure'));
  expect(Math.abs(title.x - figure.x)).toBeLessThan(2);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('laptop: no scrollbar beside the menu, and the dashboard fits a 1440x900 screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openDashboard(page);
  const fits = await page
    .locator('.dash-scope:has(> .dash-kpis)')
    .evaluate((el) => el.scrollHeight <= el.clientHeight);
  expect(fits).toBe(true);

  // The menu still scrolls on a short screen; only its bar is hidden.
  await page.setViewportSize({ width: 1440, height: 600 });
  const menu = page.locator('.app-sidebar nav');
  await expect(menu).toHaveCSS('scrollbar-width', 'none');
  await menu.hover();
  await page.mouse.wheel(0, 2000);
  await expect(menu.getByRole('link', { name: 'Settings' })).toBeInViewport({ ratio: 1 });
});

// The owner's rule: one figure to a line, and nothing on the dashboard to scroll, even on a low
// laptop screen (1440x789 is a 1440x900 laptop less the browser's own bars).
for (const theme of ['light', 'glass'] as const) {
  for (const [width, height] of [
    [1366, 768],
    [1440, 789],
    [1440, 900],
  ] as const) {
    test(`${theme}, ${width}x${height}: one figure to a line, uncut, and nothing scrolls`, async ({
      page,
    }) => {
      // The fullest case: a purchase target is set, and the amounts run to crores.
      await page.route('**/dashboard/overview?*', async (route) => {
        const response = await route.fetch();
        const full: Record<string, unknown> = {
          monthlyPurchaseTargetBags: 20000,
          customerDue: '23475000.00',
          customerCreditLimit: '22500000.00',
          supplierCreditLimit: '105000000.00',
          availableCashAndBank: '12345678.00',
        };
        const body = JSON.parse(await response.text(), (key, value: unknown) =>
          key in full ? full[key] : value,
        ) as unknown;
        await route.fulfill({ response, json: body });
      });
      await page.setViewportSize({ width, height });
      await openDashboard(page, theme);
      const main = page.getByRole('main');
      const credit = main.getByRole('region', { name: 'Credit Total' });
      await expect(credit.getByRole('progressbar')).toBeVisible();
      await expect(credit.getByText('৳ 10,50,00,000')).toBeVisible();

      for (const [name, count] of [
        ['Key Information', 4],
        ['Credit Total', 2],
      ] as const) {
        const lines = main.getByRole('region', { name }).getByRole('listitem');
        await expect(lines).toHaveCount(count);
        for (let i = 1; i < count; i += 1) {
          const above = await box(lines.nth(i - 1));
          const line = await box(lines.nth(i));
          expect(line.y).toBeGreaterThanOrEqual(above.y + above.height);
          expect(Math.abs(line.x - above.x)).toBeLessThan(1);
        }
      }

      const scrolling = await page
        .locator('.dash-scope:has(> .dash-kpis)')
        .evaluate((el) =>
          [el, ...el.querySelectorAll('section')]
            .filter((part) => part.scrollHeight > part.clientHeight)
            .map((part) => part.getAttribute('aria-labelledby') ?? 'dashboard'),
        );
      expect(scrolling).toEqual([]);
      const cut = await main
        .locator('li.dash-box :is(p, span)')
        .evaluateAll((parts) =>
          parts.filter((part) => part.scrollWidth > part.clientWidth + 1).map((p) => p.textContent),
        );
      expect(cut).toEqual([]);
    });
  }
}
