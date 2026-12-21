import { expect, test, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  owner: ['owner@example.com', 'e2e-owner-pass'],
  manager: ['manager@example.com', 'e2e-manager-pass'],
} as const;

async function signIn(page: Page, who: keyof typeof ACCOUNTS, next: string) {
  const [email, password] = ACCOUNTS[who];
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next);
}

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
});

test('platform owner resets the database from the Danger Zone', async ({ page }) => {
  await signIn(page, 'owner', '/b/example-cement/settings/users');
  await expect(page.getByRole('heading', { name: 'Danger Zone' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset Database' }).click();
  const dialog = page.getByRole('dialog', { name: 'Reset the whole database?' });

  const submit = dialog.getByRole('button', { name: 'Delete all business data' });
  await dialog.getByLabel('Your password').fill('wrong-password');
  await dialog.getByLabel('Type RESET to confirm').fill('RESET');
  await submit.click();
  await expect(dialog.getByLabel('Your password')).toHaveAccessibleDescription(
    'The password is not correct.',
  );

  await dialog.getByLabel('Your password').fill('e2e-owner-pass');
  await submit.click();
  await expect(page.getByText('Database reset: 33 tables were emptied.')).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('a manager does not see the Danger Zone', async ({ page }) => {
  await signIn(page, 'manager', '/b/example-cement/settings/users');
  await expect(
    page.getByRole('heading', { name: 'Users' }).or(page.getByRole('table')),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Danger Zone' })).toHaveCount(0);
});
