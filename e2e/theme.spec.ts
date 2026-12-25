import { expect, test } from '@playwright/test';

/** Midnight Royal Blue is a choice, never the default, and paper stays white in it. */
test('the night theme is chosen from the menu, survives a reload and prints on white', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);

  await page.goto('/login?next=%2Fb%2Fexample-cement');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'glass');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/b\/example-cement$/);

  await page.getByRole('button', { name: 'User menu' }).click();
  await page.getByRole('button', { name: 'Midnight Royal Blue' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(7, 22, 46)');

  await page.goto('/b/example-cement/cashbook/print');
  const sheet = page.locator('.doc-scope .bg-doc-paper').first();
  await expect(sheet).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  const light = await page.evaluate(() => getComputedStyle(document.body, '::before').content);
  expect(light).toBe('none');
  await expect(sheet).toHaveCSS('color', 'rgb(24, 24, 27)');
  // The balance sheet page itself, printed from the browser's menu, goes to paper in the light theme.
  await page.emulateMedia({ media: null });
  await page.goto('/b/example-cement/balance-sheet');
  await expect(page.getByRole('link', { name: 'Print', exact: true })).toBeVisible();
  await page.evaluate(() => {
    window.addEventListener('beforeprint', () => {
      document.body.dataset.printedIn = document.documentElement.dataset.theme;
    });
  });
  await page.pdf();
  await expect(page.locator('body')).toHaveAttribute('data-printed-in', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
  expect(errors).toEqual([]);
});

/** Glass is the default: one deep blue for the active menu and main actions, and white paper. */
test('the glass theme: blue actions, round user button, nothing painted on paper', async ({
  page,
}) => {
  await page
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  await page.goto('/login?next=%2Fb%2Fexample-cement%2Fcustomers');
  await page.getByLabel('Email or phone').fill('owner@example.com');
  await page.getByLabel('Password', { exact: true }).fill('e2e-owner-pass');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'glass');

  const active = page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Customers' });
  await expect(active).toHaveCSS('color', 'rgb(255, 255, 255)');
  const create = page.getByRole('link', { name: 'New customer' });
  await expect(create).toHaveCSS('background-image', /linear-gradient/);
  await expect(create).toHaveCSS('border-radius', '12px');
  await create.hover();
  await expect(create).toHaveCSS('background-color', 'rgb(30, 64, 175)');
  await expect(create).toHaveCSS('opacity', '1');
  await expect(page.getByRole('button', { name: 'User menu' })).toContainText('E');

  await page.emulateMedia({ media: 'print' });
  const light = await page.evaluate(() => getComputedStyle(document.body, '::before').content);
  expect(light).toBe('none');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});
