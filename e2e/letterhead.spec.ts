import { expect, test, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  owner: ['owner@example.com', 'e2e-owner-pass'],
  manager: ['manager@example.com', 'e2e-manager-pass'],
} as const;

async function signIn(page: Page, who: keyof typeof ACCOUNTS, next: string) {
  const [email, password] = ACCOUNTS[who];
  await page
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next);
}

test('the owner edits the printed letterhead and it reaches the printed sheet', async ({
  page,
}) => {
  await signIn(page, 'owner', '/b/example-cement/settings/letterhead');

  const tagline = page.getByLabel('What the business deals in (English)');
  await expect(tagline).toHaveValue('All Kind of Rod WholeSaler');
  await tagline.fill('All Kind of Rod & Cement WholeSaler');
  await page.getByLabel('Number 3').fill('');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Letterhead saved')).toBeVisible();

  // The head of a printed sheet now carries the new line, and the dropped number is gone.
  await page.goto('/b/example-cement/reports/sales/print?month=2026-11');
  await expect(page.getByText('M/S Example Enterprise')).toBeVisible();
  await expect(page.getByText('All Kind of Rod & Cement WholeSaler')).toBeVisible();
  const contact = page.getByText('1/1, Example Ferry Ghat, Example Town', { exact: false });
  await expect(contact).toContainText('01700000000');
  await expect(contact).not.toContainText('01900000000');

  // The mock API keeps one head for the whole run: put back what the other specs expect.
  await page.goto('/b/example-cement/settings/letterhead');
  await page.getByLabel('What the business deals in (English)').fill('All Kind of Rod WholeSaler');
  await page.getByLabel('Number 3').fill('01900000000');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Letterhead saved')).toBeVisible();
});

test('a manager has no letterhead tab and is refused the page', async ({ page }) => {
  await signIn(page, 'manager', '/b/example-cement/settings/users');
  await expect(page.getByRole('link', { name: 'Letterhead' })).toHaveCount(0);
  await page.goto('/b/example-cement/settings/letterhead');
  await expect(page.getByRole('heading', { name: 'No access' })).toBeVisible();
});
