import { expect, test, type Browser, type Page } from '@playwright/test';
import { pickOption } from './pick';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  manager: ['manager@example.com', 'e2e-manager-pass'],
  salesman: ['salesman@example.com', 'e2e-salesman-pass'],
} as const;

async function as(browser: Browser, who: keyof typeof ACCOUNTS, next: string): Promise<Page> {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'NEXT_LOCALE', value: 'en', url: 'http://localhost:3000' }]);
  const page = await context.newPage();
  const [email, password] = ACCOUNTS[who];
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email or phone').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => url.pathname === next.split('?')[0]);
  return page;
}

/**
 * A customer of this spec's own, so the records below leave the seeded customers' ledgers and
 * balances exactly as the other specs expect them.
 */
async function newCustomer(page: Page) {
  await page.goto('/b/example-cement/customers/new');
  await page.getByLabel('Name (English)').fill('Invoice Print Shop');
  await page.getByLabel('Phone').fill('01000000777');
  await page.getByLabel('Address').fill('12 Printing Road');
  // The first real area (locale-independent: the option label is translated).
  await page.getByLabel('Area').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { name: 'Invoice Print Shop' })).toBeVisible();
}

/** Buy stock, order it, deliver it: the invoice needs a real delivery behind it. */
async function deliverSomething(page: Page, product: RegExp) {
  await page.goto('/b/example-cement/purchases/new');
  await page.getByLabel('Supplier *').selectOption({ index: 1 });
  await pickOption(page, 'Add a product', product.source.slice(8), product);
  await page.getByLabel('Quantity (Bag)').fill('200');
  await page.getByLabel('Unit price').fill('500');
  await page.getByLabel('Payment method').selectOption('cash');
  await page.getByRole('button', { name: 'Save purchase' }).click();
  await expect(page.getByText('Purchase saved.')).toBeVisible();

  await page.goto('/b/example-cement/sales/new');
  await pickOption(page, 'Customer', 'Invoice Print Shop', /Invoice Print Shop/);
  await pickOption(page, 'Add a product', product.source.slice(8), product);
  await page.getByLabel('Quantity (Bag)').fill('100');
  await page.getByLabel('Unit price').fill('565');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const orderHeading = await page.getByRole('heading', { name: /Order ORD-\d+/ }).textContent();

  // Part of it only: the collection form offers open orders, so the rest stays to deliver.
  await page.getByRole('link', { name: 'Deliver', exact: true }).click();
  await page.getByLabel('Quantity (Bag)').fill('80');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const heading = await page.getByRole('heading', { name: /Delivery DEL-\d+/ }).textContent();
  return {
    order: orderHeading!.replace('Order ', '').trim(),
    delivery: heading!.replace('Delivery ', '').trim(),
  };
}

test('an invoice prints the delivery and the money taken against its order', async ({
  browser,
}) => {
  const manager = await as(browser, 'manager', '/b/example-cement/sales');
  await newCustomer(manager);
  const { order, delivery } = await deliverSomething(manager, /P-0010 Sample OPC 10/);

  // Straight from the delivery: no money has come in yet.
  await manager.getByRole('link', { name: `Print the invoice for ${delivery}` }).click();
  // The sheet itself, so the app's own chrome (which also names the business) is out of the way.
  const sheet = manager.locator('#main article');
  await expect(sheet.getByRole('heading', { name: 'Invoice' })).toBeVisible();
  await expect(sheet.getByText(delivery)).toBeVisible();
  // The printed head: the business's own letterhead, not the app's generic name.
  await expect(sheet.getByText('M/S Example Enterprise')).toBeVisible();
  await expect(sheet.getByText('All Kind of Rod WholeSaler')).toBeVisible();
  await expect(sheet.getByText('Invoice Print Shop')).toBeVisible();
  await expect(sheet.getByText('+8801000000777')).toBeVisible();
  await expect(sheet.getByText('12 Printing Road, Bhairab')).toBeVisible();
  await expect(sheet.getByText('Sample OPC 10')).toBeVisible();
  await expect(sheet.getByText('80 Bag')).toBeVisible();
  await expect(sheet.getByText('৳45,200').first()).toBeVisible();
  await expect(
    sheet.getByText('No payment has been received against this order yet.'),
  ).toBeVisible();

  // On paper the app's own chrome is gone and only the sheet is left.
  await manager.emulateMedia({ media: 'print' });
  await expect(manager.getByRole('button', { name: 'Print' })).toBeHidden();
  await expect(manager.getByRole('navigation').first()).toBeHidden();
  await expect(sheet.getByRole('heading', { name: 'Invoice' })).toBeVisible();
  await manager.emulateMedia({ media: 'screen' });

  // Payment against that order, then the same invoice carries it.
  await manager.goto('/b/example-cement/collections/new');
  await pickOption(manager, 'Customer', 'Invoice Print Shop', /Invoice Print Shop/);
  await manager.getByLabel('Amount').fill('15000');
  await manager.getByLabel('Method').selectOption('bkash');
  // Point the payment at the order this delivery came from.
  const orderSelect = manager.getByLabel('Against which order');
  const value = await orderSelect.locator('option', { hasText: order }).getAttribute('value');
  await orderSelect.selectOption(value!);
  await manager.getByLabel('Reference').fill('TRX-E2E-01');
  await manager.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(manager.getByText('The collection was saved.')).toBeVisible();
  const receipt = (await manager
    .getByRole('heading', { name: /Collection COL-\d+/ })
    .textContent())!
    .replace('Collection ', '')
    .trim();

  await manager.goto('/b/example-cement/deliveries');
  await manager
    .getByRole('link', { name: `Print the invoice for ${delivery}` })
    .first()
    .click();
  const payments = manager.getByRole('region', { name: 'Payment Information' });
  await expect(payments.getByText('bKash')).toBeVisible();
  await expect(payments.getByText('TRX-E2E-01')).toBeVisible();
  await expect(payments.getByText('৳15,000')).toBeVisible();
  await expect(manager.locator('#main article').getByText(/Current due/)).toBeVisible();

  // The same payment on its own sheet.
  await manager.goto('/b/example-cement/collections');
  await manager
    .getByRole('link', { name: `Print the receipt for ${receipt}` })
    .first()
    .click();
  const receiptSheet = manager.locator('#main article');
  await expect(receiptSheet.getByRole('heading', { name: 'Money receipt' })).toBeVisible();
  await expect(receiptSheet.getByText(receipt)).toBeVisible();
  await expect(receiptSheet.getByText('TxnID:')).toBeVisible();
  await expect(receiptSheet.getByText('TRX-E2E-01')).toBeVisible();
  await expect(receiptSheet.getByText('Amount received')).toBeVisible();
  await expect(receiptSheet.getByText('৳15,000')).toBeVisible();
  await expect(receiptSheet.getByText('Customer’s signature')).toBeVisible();
  await expect(receiptSheet.getByText('Thank You!')).toBeVisible();
});

test('a salesman is refused the invoice and the receipt', async ({ browser }) => {
  const salesman = await as(browser, 'salesman', '/b/example-cement/sales');
  await salesman.goto('/b/example-cement/deliveries/d-does-not-matter/invoice');
  await expect(salesman.getByRole('heading', { name: 'No access' })).toBeVisible();
  await salesman.goto('/b/example-cement/collections/c-does-not-matter/receipt');
  await expect(salesman.getByRole('heading', { name: 'No access' })).toBeVisible();
});

test('Bengali and night theme: the invoice and the receipt render without errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.context().addCookies([
    { name: 'NEXT_LOCALE', value: 'bn', url: 'http://localhost:3000' },
    { name: 'theme', value: 'night', url: 'http://localhost:3000' },
  ]);
  const [email, password] = ACCOUNTS.manager;
  await page.goto('/login?next=%2Fb%2Fexample-cement%2Fdeliveries');
  await page.getByLabel('ইমেইল বা ফোন').fill(email);
  await page.getByLabel('পাসওয়ার্ড', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'লগইন' }).click();

  // The delivery made by the test above is the newest row.
  await page
    .getByRole('link', { name: /চালান প্রিন্ট/ })
    .first()
    .click();
  await expect(page.locator('#main article').getByRole('heading', { name: 'চালান' })).toBeVisible();
  // The head prints in the reader's language, from the business's own letterhead.
  await expect(page.getByText('এম/এস এক্সাম্পল এন্টারপ্রাইজ')).toBeVisible();

  await page.goto('/b/example-cement/collections');
  await page
    .getByRole('link', { name: /রসিদ প্রিন্ট/ })
    .first()
    .click();
  await expect(
    page.locator('#main article').getByRole('heading', { name: 'টাকার রসিদ' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
