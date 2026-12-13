import type { Page } from '@playwright/test';

/**
 * Picks an option in a SearchSelect dropdown: open the combobox, type to search (the server
 * filters), click the option.
 */
export async function pickOption(
  page: Page,
  combobox: string | RegExp,
  search: string,
  option: string | RegExp,
) {
  await page.getByRole('combobox', { name: combobox }).click();
  await page.getByRole('searchbox', { name: combobox }).fill(search);
  await page.getByRole('option', { name: option }).click();
}
