import { render, screen, type RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import { expect } from 'vitest';
import bn from '../messages/bn.json';
import en from '../messages/en.json';
import type { Locale } from '@/core/i18n/config';

const messages = { bn, en };

export function renderWithIntl(
  ui: ReactElement,
  { locale = 'en', ...options }: { locale?: Locale } & RenderOptions = {},
) {
  return render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Dhaka">
      {ui}
    </NextIntlClientProvider>,
    options,
  );
}

/**
 * Basic accessibility check with axe-core. Colour contrast is skipped here because jsdom does
 * not compute styles; it is covered by src/core/theme/contrast.test.ts on the real tokens.
 */
export async function expectNoA11yViolations(container: Element) {
  const results = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  const summary = results.violations.map((v) => `${v.id}: ${v.help}`);
  expect(summary).toEqual([]);
}

const MORE = /^(More|আরও)$/;

/**
 * Opens a detail page's "More" menu, if the page has one (call after the page has loaded).
 * Returns false when there is no menu at all (the user may do nothing more).
 */
export async function openMore(): Promise<boolean> {
  const button = screen.queryByRole('button', { name: MORE });
  if (!button) return false;
  if (button.getAttribute('aria-expanded') !== 'true') await userEvent.click(button);
  return true;
}

/** Waits for the "More" menu, opens it and clicks the item named `name`. */
export async function clickMoreItem(name: string | RegExp) {
  const button = await screen.findByRole('button', { name: MORE });
  if (button.getAttribute('aria-expanded') !== 'true') await userEvent.click(button);
  const item =
    screen.queryByRole('button', { name }) ?? screen.getByRole('link', { name: name as string });
  await userEvent.click(item);
}

/**
 * Picks an option in a `SearchSelect` dropdown: opens the combobox with that name, then clicks
 * the option. The list is already loaded or on its way, so the option is awaited.
 */
export async function choose(combobox: RegExp | string, option: RegExp | string) {
  await userEvent.click(await screen.findByRole('combobox', { name: combobox }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}
