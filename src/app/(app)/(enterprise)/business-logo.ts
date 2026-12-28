import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Owner-approved exception to "no business name in code" (DECISIONS.md, 2026-12-14): the three
 * businesses the owner named get their real logo image on the Enterprise Dashboard card instead of
 * a generic initials badge. The exact business `slug` isn't visible from this repo (it lives in
 * the database), so this matches on the English name of the company it distributes for (its
 * `principalSupplier`, else its own name) instead; a business not listed here simply falls back
 * to the initials badge (`BusinessCard`'s default), nothing breaks. If the owner gives the exact
 * slugs later, switch this map to key on `business.slug` instead.
 *
 * The files themselves (`public/dashboard/logos/*`) aren't committed yet — the owner still needs
 * to send them as real file attachments. Until each one lands, `existsSync` below makes this a
 * no-op (initials badge shows instead) rather than a broken `<img>`.
 */
const LOGO_BY_NAME_KEYWORD: readonly { keyword: string; file: string }[] = [
  { keyword: 'akij', file: 'akij.png' },
  { keyword: 'bsrm', file: 'bsrm-rod.png' },
  { keyword: 'rod', file: 'bsrm-rod.png' },
  { keyword: 'unique cement', file: 'unique-cement.png' },
];

export function businessLogoSrc(companyNameEn: string): string | undefined {
  const name = companyNameEn.toLowerCase();
  const file = LOGO_BY_NAME_KEYWORD.find((entry) => name.includes(entry.keyword))?.file;
  if (!file) return undefined;
  return existsSync(join(process.cwd(), 'public', 'dashboard', 'logos', file))
    ? `/dashboard/logos/${file}`
    : undefined;
}

const BG_BY_NAME_KEYWORD: readonly { keyword: string; file: string }[] = [
  { keyword: 'akij', file: 'jesan-enterprise-cement-bg.webp' },
  { keyword: 'bsrm', file: 'zisan-traders-steel-bg.webp' },
  { keyword: 'rod', file: 'zisan-traders-steel-bg.webp' },
  { keyword: 'unique cement', file: 'pr-trade-cement-bg.webp' },
];

export function businessCardBgSrc(companyNameEn: string): string | undefined {
  const name = companyNameEn.toLowerCase();
  const file = BG_BY_NAME_KEYWORD.find((entry) => name.includes(entry.keyword))?.file;
  if (!file) return undefined;
  return existsSync(join(process.cwd(), 'public', 'images', 'business-cards', file))
    ? `/images/business-cards/${file}`
    : undefined;
}
