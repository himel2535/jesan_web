import { expect, test, type Browser, type Page } from '@playwright/test';
import { clickMore } from './more-menu';

/** Test-only accounts of e2e/mock-api.mjs (no real passwords). */
const ACCOUNTS = {
  owner: ['owner@example.com', 'e2e-owner-pass'],
  manager: ['manager@example.com', 'e2e-manager-pass'],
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

test('owner records capital → the fund and cash book count it → voids it', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/capital');
  await expect(owner.getByText('Fund control')).toBeVisible();

  // Every entry names an investor: add one right in the form, then record the money in their name.
  await owner.goto('/b/example-cement/capital/entries/new');
  await owner.getByRole('button', { name: 'Add a new investor' }).click();
  await owner.getByLabel('Name', { exact: true }).fill('Rahim Uddin');
  await owner.getByRole('button', { name: 'Add investor' }).click();
  await expect(owner.getByLabel('Investor', { exact: true })).toHaveValue(/.+/);
  await expect(owner.getByRole('option', { name: /Rahim Uddin/ })).toBeAttached();
  await owner.getByLabel('Amount').fill('250000');
  await owner.getByRole('button', { name: 'Save' }).click();
  await expect(owner.getByText('The capital entry was saved.')).toBeVisible();
  await expect(owner.getByText('৳2,50,000').first()).toBeVisible();

  // Straight after saving, the investment receipt can be printed.
  await owner.getByRole('link', { name: /Print voucher CAP-/ }).click();
  await expect(owner.getByRole('heading', { name: 'Investment receipt' })).toBeVisible();
  await expect(owner.getByText('In words: Taka two lakh fifty thousand only')).toBeVisible();
  await expect(owner.getByText('Rahim Uddin')).toBeVisible();

  await owner.goto('/b/example-cement/capital');
  await expect(owner.getByText('৳2,50,000').first()).toBeVisible();

  // The investor list counts it: once, ৳2,50,000, in Rahim's name.
  await owner.goto('/b/example-cement/capital/investors');
  const row = owner.getByRole('row', { name: /Rahim Uddin/ });
  await expect(row).toContainText('INV-0001');
  await expect(row).toContainText('৳2,50,000');

  await owner.goto('/b/example-cement/cashbook');
  await expect(owner.getByTestId('cash-book-financing')).toContainText('৳2,50,000');

  await owner.goto('/b/example-cement/capital/entries');
  await owner
    .getByRole('link', { name: /CAP-\d+/ })
    .first()
    .click();
  await clickMore(owner, 'Void');
  await owner.getByLabel('Reason for the change').fill('Entered by mistake');
  await owner.getByRole('button', { name: 'Void the entry' }).click();
  await expect(owner.getByText('The capital entry was voided.')).toBeVisible();
  await expect(owner.getByText('This record is void')).toBeVisible();

  // A voided entry no longer counts toward the investor.
  await owner.goto('/b/example-cement/capital/investors');
  await expect(owner.getByRole('row', { name: /Rahim Uddin/ })).not.toContainText('৳2,50,000');

  await owner.goto('/b/example-cement/cashbook');
  await expect(owner.getByTestId('cash-book-financing')).toHaveCount(0);
});

test('money put in by bank is not cash until the owner moves it', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/capital');
  // A bank investment: the bank pocket holds it, the cash pocket holds nothing.
  await owner.goto('/b/example-cement/capital/entries/new');
  await owner.getByLabel('Investor', { exact: true }).selectOption({ index: 1 });
  await owner.getByLabel('Method').selectOption('bank');
  await owner.getByLabel('Amount').fill('100000');
  await owner.getByRole('button', { name: 'Save' }).click();
  await expect(owner.getByText('The capital entry was saved.')).toBeVisible();

  await owner.goto('/b/example-cement/capital');
  const pockets = owner.getByRole('table').filter({ hasText: 'Can spend now' });
  await expect(pockets.getByRole('row', { name: /Bank transfer/ })).toContainText('৳1,00,000');
  await expect(pockets.getByRole('row', { name: /^Cash/ })).toContainText('৳0');

  // Take 40,000 out of the bank into cash.
  await owner.getByRole('link', { name: 'Move money between methods' }).click();
  await owner.getByLabel('Move from').selectOption('bank');
  await owner.getByLabel('Move to').selectOption('cash');
  await owner.getByLabel('Amount').fill('40000');
  await owner.getByRole('button', { name: 'Move the money' }).click();
  await expect(owner.getByText('The money was moved.')).toBeVisible();
  await expect(owner.getByText('MTR-0001').first()).toBeVisible();

  await owner.goto('/b/example-cement/capital');
  await expect(pockets.getByRole('row', { name: /^Cash/ })).toContainText('৳40,000');
  await expect(pockets.getByRole('row', { name: /Bank transfer/ })).toContainText('৳60,000');

  // Voiding hands it back.
  await owner.goto('/b/example-cement/capital/method-transfers');
  await owner
    .getByRole('link', { name: /MTR-0001/ })
    .first()
    .click();
  await clickMore(owner, 'Void');
  await owner.getByLabel('Reason for the change').fill('Wrong day');
  await owner.getByRole('button', { name: 'Void the move' }).click();
  await expect(owner.getByText('The move was voided.')).toBeVisible();
});

test('a manager has no capital menu and a direct visit is refused', async ({ browser }) => {
  const manager = await as(browser, 'manager', '/b/example-cement/expenses');
  await expect(manager.getByRole('link', { name: 'Capital & fund' })).toHaveCount(0);
  await manager.goto('/b/example-cement/capital');
  await expect(manager.getByText('Capital & fund', { exact: true })).toHaveCount(0);
});

test('capital lists: print and "add" sit at the right end of the filter line', async ({
  browser,
}) => {
  const owner = await as(browser, 'owner', '/b/example-cement/capital');
  const pages = ['entries', 'transfers', 'method-transfers'];
  for (const width of [1280, 1366, 1440, 1536]) {
    await owner.setViewportSize({ width, height: 900 });
    for (const path of pages) {
      await owner.goto(`/b/example-cement/capital/${path}?status=active`);
      const print = owner.getByRole('main').getByRole('link', { name: 'Print', exact: true });
      await expect(print).toHaveCount(1);
      await expect(print).toHaveAttribute('href', new RegExp(`/${path}/print\\?status=active$`));
      const add = owner.locator(`main a[href$="/capital/${path}/new"]`);
      const boxes = await Promise.all(
        [owner.getByLabel('From', { exact: true }), owner.getByLabel('Status'), print, add].map(
          (l) => l.boundingBox(),
        ),
      );
      const [from, status, printBox, addBox] = boxes.map((b) => b!);
      const bottom = (b: { y: number; height: number }) => b.y + b.height;
      for (const box of [status, printBox, addBox]) {
        expect(Math.abs(bottom(box!) - bottom(from!)), `${path} at ${width}`).toBeLessThan(4);
      }
      expect(printBox!.x).toBeGreaterThan(status!.x + status!.width);
      expect(addBox!.x).toBeGreaterThan(printBox!.x);
    }
  }
});

test('capital entries: the three figure cards fill the row edge to edge', async ({ browser }) => {
  const owner = await as(browser, 'owner', '/b/example-cement/capital/entries');
  const cards = owner.getByRole('main').getByRole('article');
  const filters = owner.locator('main div', { has: owner.getByLabel('From', { exact: true }) });
  for (const width of [768, 1280, 1440]) {
    await owner.setViewportSize({ width, height: 900 });
    await expect(cards).toHaveCount(3);
    const first = (await cards.first().boundingBox())!;
    const last = (await cards.last().boundingBox())!;
    const main = (await filters.first().boundingBox())!;
    expect(last.y, `one row at ${width}`).toBe(first.y);
    expect(Math.abs(first.x - main.x), `left edge at ${width}`).toBeLessThan(2);
    expect(
      Math.abs(last.x + last.width - (main.x + main.width)),
      `right edge at ${width}`,
    ).toBeLessThan(2);
  }
});
