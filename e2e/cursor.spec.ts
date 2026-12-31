import { pickOption } from './pick';
import { expect, test, type Locator, type Page } from '@playwright/test';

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
  await page.waitForURL((url) => url.pathname === next.split('?')[0]);
}

/**
 * What the mouse actually shows on this element, from the compiled stylesheet. The rule lives in
 * src/app/globals.css (@layer base), so only a real browser on a real build can check it.
 */
function cursorOf(target: Locator) {
  return target.evaluate((el) => getComputedStyle(el).cursor);
}

async function expectPointer(target: Locator) {
  await expect(target).toBeVisible();
  expect(await cursorOf(target)).toBe('pointer');
}

async function expectNotAllowed(target: Locator) {
  await expect(target).toBeVisible();
  expect(await cursorOf(target)).toBe('not-allowed');
}

test.beforeEach(async ({ context }) => {
  await context.addCookies([
    { name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' },
    { name: 'theme', value: 'glass', url: 'http://localhost:3000' },
  ]);
});

test('user menu: the hand shows on the trigger and on every button inside it', async ({ page }) => {
  await signIn(page, 'owner', '/b/example-cement');

  const trigger = page.getByRole('button', { name: 'User menu' });
  await expectPointer(trigger);
  await trigger.click();

  // Language and theme are buttons, not links: the reported bug was that these stayed arrows.
  await expectPointer(page.getByRole('group', { name: 'Language' }).getByRole('button').first());
  await expectPointer(page.getByRole('button', { name: 'Midnight Royal Blue' }));
  await expectPointer(page.getByRole('button', { name: 'Sign out' }));
  // The link beside them was always right; it must stay right.
  await expectPointer(page.getByRole('link', { name: 'Change password' }));
});

test('shell: the sidebar toggle keeps the hand in both states', async ({ page }) => {
  await signIn(page, 'owner', '/b/example-cement');

  const collapse = page.getByRole('button', { name: 'Collapse sidebar' });
  await expectPointer(collapse);
  await collapse.click();
  await expectPointer(page.getByRole('button', { name: 'Expand sidebar' }));
});

test('list page: select, row actions menu and the disabled pagination arrow', async ({ page }) => {
  await signIn(page, 'manager', '/b/example-cement/products');

  await expectPointer(page.getByLabel('Category'));

  const actions = page.getByRole('button', { name: /^Actions for / }).first();
  await expectPointer(actions);
  await actions.click();
  await expectPointer(page.getByRole('link', { name: 'Edit' }).first());

  // Page 1, so "Previous" is the aria-disabled span, not a link.
  await expectNotAllowed(page.locator('[aria-disabled="true"]').filter({ hasText: 'Previous' }));
  await expectPointer(page.getByRole('link', { name: 'Page 2' }));
});

test('order form: checkbox, its label, and a product already on the order', async ({ page }) => {
  await signIn(page, 'owner', '/b/example-cement/sales/new');

  await expectPointer(page.getByRole('checkbox').first());
  await expectPointer(page.locator('label:has(> input[type="checkbox"])').first());

  // Pick a customer, then a product: the product is then on the order, so its row goes disabled.
  await pickOption(page, 'Customer', 'Sample Store One', /C-00001/);
  await page.getByRole('combobox', { name: 'Add a product' }).click();
  await page.getByRole('searchbox', { name: 'Add a product' }).fill('P-0001');
  const product = page.getByRole('option', { name: /Sample PCC 01/ });
  await expectPointer(product);
  await product.click();
  await page.getByRole('combobox', { name: 'Add a product' }).click();
  await expectNotAllowed(page.getByRole('option', { name: /Sample PCC 01/ }));
});

test('a disabled select says not-allowed', async ({ page }) => {
  await signIn(page, 'manager', '/b/example-cement/collections/new');
  // No customer picked yet, so the "against order" select is disabled.
  const disabledSelect = page.locator('select:disabled').first();
  await expectNotAllowed(disabledSelect);
});
