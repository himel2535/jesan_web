import { expect, test, type Page } from '@playwright/test';

/** Test-only account of e2e/mock-api.mjs (no real password). */
const OWNER = ['owner@example.com', 'e2e-owner-pass'] as const;

const TEXT = {
  en: {
    cookie: 'en',
    emailLabel: 'Email or phone',
    passwordLabel: 'Password',
    signIn: 'Sign in',
    summary: 'Financial Summary',
    month: (title: string) => `Choose month for ${title}`,
    year: (title: string) => `Choose year for ${title}`,
  },
  bn: {
    cookie: 'bn',
    emailLabel: 'ইমেইল বা ফোন',
    passwordLabel: 'পাসওয়ার্ড',
    signIn: 'লগইন',
    summary: 'আর্থিক সারসংক্ষেপ',
    month: (title: string) => `${title}-এর মাস বাছুন`,
    year: (title: string) => `${title}-এর বছর বাছুন`,
  },
} as const;

async function openDashboard(page: Page, lang: 'en' | 'bn', theme: 'glass' | 'night') {
  const text = TEXT[lang];
  await page.context().addCookies([
    { name: 'NEXT_LOCALE', value: text.cookie, url: 'http://localhost:3000' },
    { name: 'theme', value: theme, url: 'http://localhost:3000' },
  ]);
  await page.goto('/login?next=%2Fb%2Fexample-cement');
  await page.getByLabel(text.emailLabel).fill(OWNER[0]);
  await page.getByLabel(text.passwordLabel, { exact: true }).fill(OWNER[1]);
  await page.getByRole('button', { name: text.signIn }).click();
  await page.waitForURL((url) => url.pathname === '/b/example-cement');
  await expect(page.getByRole('main').getByRole('link').first()).toBeVisible();
}

/** Where `DD_SHOT_DIR` is set, keep a picture of each open list so it can be looked at. */
async function shoot(page: Page, name: string) {
  const dir = process.env['DD_SHOT_DIR'];
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` });
}

for (const lang of ['en', 'bn'] as const) {
  for (const theme of ['glass', 'night'] as const) {
    test(`dashboard filters open, pick and request the right window (${lang}, ${theme})`, async ({
      page,
    }) => {
      const text = TEXT[lang];
      const summaryRequests: URL[] = [];
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.pathname.endsWith('/dashboard/finance-summary')) summaryRequests.push(url);
      });
      await openDashboard(page, lang, theme);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const main = page.getByRole('main');

      // KPI cards no longer have month/year dropdowns — verify none exist in KPI sections.
      for (const section of [/^Today$/, lang === 'en' ? 'This Month' : 'এই মাস']) {
        const region = main.getByRole('region', { name: section });
        await expect(region.getByRole('combobox')).toHaveCount(0);
      }

      // Financial Summary: its list sits inside a scrolling panel but must not be clipped by it.
      const summaryMonth = main.getByRole('combobox', { name: text.month(text.summary) });
      await summaryMonth.click();
      const summaryList = page.getByRole('listbox', { name: text.month(text.summary) });
      await expect(summaryList).toBeVisible();
      await expect(summaryList).toBeInViewport({ ratio: 1 });
      await shoot(page, `summary-month-${lang}-${theme}`);
      await summaryList.getByRole('option').first().click();
      await expect(summaryList).toBeHidden();

      // An earlier year, so the window really changes whatever today's date is: on 1 January the
      // first month is the one already chosen, and nothing would be asked for.
      const summaryYear = main.getByRole('combobox', { name: text.year(text.summary) });
      await summaryYear.click();
      const yearList = page.getByRole('listbox', { name: text.year(text.summary) });
      await expect(yearList).toBeVisible();
      await shoot(page, `summary-year-${lang}-${theme}`);
      await yearList.getByRole('option').first().click();
      await expect(yearList).toBeHidden();

      // January of that year: the panel asks for exactly that window.
      await expect
        .poll(() => summaryRequests.some((url) => url.searchParams.get('from')?.endsWith('-01-01')))
        .toBe(true);
    });
  }
}

test('a list closes on Escape and on a click elsewhere, without picking anything', async ({
  page,
}) => {
  await openDashboard(page, 'en', 'glass');
  const main = page.getByRole('main');
  const month = main.getByRole('combobox', { name: TEXT.en.month(TEXT.en.summary) });
  const list = page.getByRole('listbox', { name: TEXT.en.month(TEXT.en.summary) });

  await month.click();
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(month).toBeFocused();

  await month.click();
  await expect(list).toBeVisible();
  await main.getByRole('heading', { name: 'Financial Summary', exact: true }).click();
  await expect(list).toBeHidden();
});

test('a list also opens and picks from the keyboard', async ({ page }) => {
  await openDashboard(page, 'en', 'glass');
  const main = page.getByRole('main');
  const month = main.getByRole('combobox', { name: TEXT.en.month(TEXT.en.summary) });
  await month.focus();
  await page.keyboard.press('ArrowDown');
  const list = page.getByRole('listbox', { name: TEXT.en.month(TEXT.en.summary) });
  await expect(list).toBeVisible();
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await expect(list).toBeHidden();
});
