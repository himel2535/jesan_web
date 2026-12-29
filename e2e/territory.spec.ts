import { expect, test, type Page } from '@playwright/test';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  manager: ['manager@example.com', 'e2e-manager-pass'],
  salesman: ['salesman@example.com', 'e2e-salesman-pass'],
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

test('territory tree: manager adds a zone that is its own territory; salesman only reads', async ({
  page,
  browser,
}) => {
  await signIn(page, 'manager', '/b/example-cement/customers/territory');
  const main = page.locator('main');
  await expect(main.getByText('Kishoreganj', { exact: true }).first()).toBeVisible();
  await expect(main.getByText('Station Road', { exact: true })).toBeVisible();
  await expect(main.getByText('Areas without a territory')).toBeVisible();

  await page.getByRole('button', { name: 'New zone' }).click();
  const dialog = page.getByRole('dialog', { name: 'New zone' });
  await dialog.getByLabel('Name (English)').fill('Narsingdi');
  await dialog.getByLabel('Name (Bangla)').fill('নরসিংদী');
  await dialog.getByLabel('This zone is also a territory').check();
  await dialog.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Created.')).toBeVisible();
  // The zone and its same-named territory both appear.
  await expect(main.getByText('Narsingdi', { exact: true })).toHaveCount(2);

  // A node's customer count links to the customer list filtered there.
  await page.getByRole('link', { name: 'Station Road: 1 customer' }).click();
  await page.waitForURL(/\/customers\?route=rt1/);
  await expect(page.getByRole('rowheader', { name: /Sample Store One/ })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(2);

  const salesman = await browser.newPage();
  await salesman
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  await signIn(salesman, 'salesman', '/b/example-cement/customers/territory');
  await expect(salesman.locator('main').getByText('Station Road', { exact: true })).toBeVisible();
  await expect(salesman.getByRole('button', { name: 'New zone' })).toHaveCount(0);
});

test('customer list filters by zone; the detail shows the whole place', async ({ page }) => {
  await signIn(page, 'manager', '/b/example-cement/customers');
  await page.getByLabel('Zone').selectOption({ label: 'Kishoreganj' });
  await page.waitForURL(/zone=zn1/);
  await expect(page.getByRole('rowheader', { name: /Sample Store One/ })).toBeVisible();
  await page.getByRole('link', { name: /Details.*Sample Store One/ }).click();
  await expect(page.locator('main')).toContainText(
    'Kishoreganj › Kishoreganj › Bhairab › Station Road › Bazar',
  );
});

test('manager hands a territory to a salesman, then ends the charge; history keeps both', async ({
  page,
}) => {
  await signIn(page, 'manager', '/b/example-cement/customers/territory');
  const main = page.locator('main');
  await expect(main.getByText('SR: Example Salesman', { exact: true })).toBeVisible();
  // Bhairab has no salesman of its own: it shows the territory's.
  await expect(main.getByText('SR: Example Salesman (territory)', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Actions for Bhairab' }).click();
  await page.getByRole('button', { name: 'Assign a salesman' }).click();
  const dialog = page.getByRole('dialog', { name: 'Salesman for Bhairab' });
  await dialog.getByLabel('Salesman (SR)').selectOption({ label: 'Example Salesman' });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Salesman assigned.')).toBeVisible();
  await expect(main.getByText('SR: Example Salesman (territory)', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Actions for Bhairab' }).click();
  await page.getByRole('button', { name: 'End the charge' }).click();
  const confirm = page.getByRole('dialog', { name: "End Example Salesman's charge?" });
  await confirm.getByLabel('Reason').fill('moved to another area');
  await confirm.getByRole('button', { name: 'End the charge' }).click();
  await expect(page.getByText('Charge ended.')).toBeVisible();

  await page.getByRole('link', { name: 'Salesmen' }).click();
  await page.waitForURL(/\/customers\/salesmen/);
  await expect(page.getByRole('rowheader', { name: 'Example Salesman' })).toHaveCount(1);
  await page.getByLabel('Status').selectOption({ label: 'All' });
  await page.waitForURL(/status=all/);
  await expect(page.getByRole('rowheader', { name: 'Example Salesman' })).toHaveCount(2);
  await expect(page.getByRole('cell', { name: 'moved to another area' })).toBeVisible();
});

test('manager sets a salesman’s monthly target; the salesman sees their own month', async ({
  page,
  browser,
}) => {
  await signIn(page, 'manager', '/b/example-cement/customers/targets');
  const row = page.getByRole('row', { name: /Example Salesman/ });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: "Set Example Salesman's target" }).click();
  const dialog = page.getByRole('dialog', { name: /Example Salesman's targets for/ });
  // Nothing at all is refused; a bag is whole.
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Set a target in a unit or in taka.')).toBeVisible();
  const bags = dialog.getByLabel('Bag to deliver');
  await bags.fill('2.5');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Enter a quantity above zero that fits the unit.')).toBeVisible();
  // The main target in bags; taka alongside, optional.
  await bags.fill('500');
  await dialog.getByLabel(/Sales target/).fill('100000');
  await expect(dialog.getByText('1 lakh taka')).toBeVisible();
  await dialog.getByLabel(/Collection target/).fill('50000');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText("Example Salesman's targets saved.")).toBeVisible();
  await expect(row).toContainText('of ৳1,00,000');
  await expect(row).toContainText(/\d+ of 500 Bag/);
  await expect(row.getByRole('button', { name: "Set Example Salesman's target" })).toHaveText(
    'Change target',
  );
  await row.getByRole('link', { name: "Example Salesman's customers and dues" }).click();
  await page.waitForURL(/\/customers\?sr=u3/);

  const salesman = await (await browser.newContext()).newPage();
  await salesman
    .context()
    .addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  await signIn(salesman, 'salesman', '/b/example-cement/customers/targets');
  await expect(salesman.getByRole('heading', { name: 'My work' })).toBeVisible();
  await expect(salesman.locator('main')).toContainText('of ৳1,00,000');
  await expect(salesman.locator('main')).toContainText('Bag delivered');
  await expect(salesman.locator('main')).toContainText('/ 500');
  await expect(salesman.getByRole('button', { name: /target/ })).toHaveCount(0);
});

test('customer cards; a salesman’s page from the Salesmen tab, biggest due first', async ({
  page,
}) => {
  await signIn(page, 'manager', '/b/example-cement/customers');
  const cards = page.getByRole('region', { name: 'Customers in all' });
  await expect(cards).toContainText('Due');
  await expect(cards).toContainText('Credit limit');
  await expect(cards).toContainText('Over the limit');
  await expect(cards).toContainText(/\d+ of \d+ owe/);

  await page.getByRole('link', { name: 'Salesmen' }).click();
  await page.waitForURL(/\/customers\/salesmen$/);
  await page.getByRole('link', { name: "Open Example Salesman's page" }).click();
  await page.waitForURL(/\/customers\/salesmen\/u3/);
  await expect(page.getByRole('heading', { name: 'Example Salesman' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Customers, biggest due first' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Customers in all' })).toContainText('Due');
  // The Salesmen tab stays lit on a salesman's page.
  await expect(page.getByRole('link', { name: 'Salesmen', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('link', { name: 'All customers' }).click();
  await page.waitForURL(/\/customers\?sr=u3/);
  await expect(page.getByLabel('Salesman (SR)')).toHaveValue('u3');
});

test('a salesman lands on their own work', async ({ page }) => {
  await signIn(page, 'salesman', '/b/example-cement');
  await expect(page.getByRole('heading', { name: 'My work' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
  await expect(page.getByRole('button', { name: /target/ })).toHaveCount(0);
});
