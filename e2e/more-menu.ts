import type { Page } from '@playwright/test';

/** Opens a detail page's "More" menu and clicks the item named `name` (en or bn label). */
export async function clickMore(page: Page, name: string, more = /^(More|আরও)$/) {
  await page.getByRole('button', { name: more }).click();
  await page.getByRole('button', { name, exact: true }).click();
}
