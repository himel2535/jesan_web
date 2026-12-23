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
  // The balance sheet prints as it looks, so it goes to paper in the light theme.
  await page.emulateMedia({ media: null });
  await page.goto('/b/example-cement/balance-sheet');
  await expect(page.getByRole('button', { name: 'Print / PDF' })).toBeVisible();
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
