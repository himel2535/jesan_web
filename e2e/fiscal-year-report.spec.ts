import { expect, test, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  owner: ['owner@example.com', 'e2e-owner-pass'],
} as const;

async function signIn(page: Page, who: keyof typeof ACCOUNTS, next = '/') {
  const [email, password] = ACCOUNTS[who];
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next.split('?')[0]);
}

test.beforeEach(async ({ context }) => {
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
});

test('the yearly update lists July to June and shows the typed month beside empty ones', async ({
  page,
}) => {
  await signIn(page, 'owner', '/b/example-cement/reports');
  await page.getByRole('link', { name: 'Yearly update' }).click();
  await page.waitForURL((url) => url.pathname === '/b/example-cement/reports/fiscal-year');

  // The mock's typed month is in FY 2024.
  await page.getByLabel('Fiscal year').selectOption('FY 2024 (Jul 2024 – Jun 2025)');
  const july = page.getByRole('row', { name: /July 2024/ });
  await expect(july).toBeVisible();
  await expect(july).toContainText('Typed');
  await expect(july).toContainText('৳1,18,000.00'); // collection
  await expect(july).toContainText('৳22,000.00'); // due at month end
  await expect(page.getByRole('row', { name: /June 2025/ })).toContainText('Not entered');
  await expect(page.getByRole('row', { name: /Year total/ })).toBeVisible();
  // The hand-over note appears for someone who may see customer due.
  await expect(page.getByText('Hand-over does not match')).toBeVisible();
});
