import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
async function signIn(page: Page, who: 'owner' | 'manager', next: string) {
  await page
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill(`${who}@example.com`);
  await page.getByLabel('Password', { exact: true }).fill(`e2e-${who}-pass`);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next);
}

test('the owner is reminded, takes a backup, and the reminder goes away', async ({ page }) => {
  await signIn(page, 'owner', '/');
  const reminder = page.getByRole('region', { name: 'Time to take a new backup' });
  await expect(reminder).toBeVisible();
  await reminder.getByRole('link', { name: 'Go to backup' }).click();

  await page.getByRole('button', { name: 'Download backup' }).click();
  const dialog = page.getByRole('dialog', { name: 'Download the full backup' });
  await dialog.getByLabel('Your password').fill('e2e-owner-pass');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Download', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('business-backup-2026-12-24.zip');
  expect(await readFile(await download.path(), 'utf8')).toBe('PK en');
  await expect(dialog).toBeHidden();
  await expect(page.getByText(/^Last backup: .*\(today\)$/)).toBeVisible();

  const status = page.waitForResponse((response) => response.url().endsWith('/admin/backup'));
  await page.goto('/');
  await status;
  await expect(page.getByRole('heading', { name: 'Jesan Group' })).toBeVisible();
  await expect(reminder).toBeHidden();
});

test('a manager sees neither the backup nor the reminder', async ({ page }) => {
  await signIn(page, 'manager', '/b/example-cement/settings/users');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Full backup' })).toHaveCount(0);
});

test('the owner copies the command that sets up the backup on a computer', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await signIn(page, 'owner', '/b/example-cement/settings/users');
  await expect(page.getByText('Not set up on any computer yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Set up on a computer' }).click();
  const dialog = page.getByRole('dialog', { name: 'Automatic backup on your computer' });
  await dialog.getByRole('button', { name: 'Mac' }).click();
  await dialog.getByRole('button', { name: 'Copy' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /^curl -fsSL https:\/\/\S+\/install\.sh \| bash$/,
  );
});
