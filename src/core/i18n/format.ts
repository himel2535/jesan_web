import { TIME_ZONE, intlTag, type Locale } from './config';

/**
 * The single place for number, money, quantity and date display.
 * Display only: amounts are calculated on the server (proposal rule 7). Strings are accepted so a
 * Decimal sent by the API as text is formatted exactly, without a float round-trip.
 */
export type NumericInput = number | bigint | string;

const TAKA = '৳';

function toIntlInput(value: NumericInput): number | bigint | `${number}` {
  return typeof value === 'string' ? (value.trim() as `${number}`) : value;
}

function isNegative(value: NumericInput): boolean {
  if (typeof value === 'string') return value.trim().startsWith('-');
  return value < 0;
}

function absolute(value: NumericInput): NumericInput {
  if (typeof value === 'string') return value.trim().replace(/^-/, '');
  if (typeof value === 'bigint') return value < 0n ? -value : value;
  return Math.abs(value);
}

export function formatNumber(
  value: NumericInput,
  locale: Locale,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(intlTag[locale], options).format(toIntlInput(value));
}

/**
 * ৳ in front, whole Taka (owner, 2026-12-08: no paisa anywhere), lakh/crore grouping:
 * ৳১২,৩৪,৫৬৮ / ৳12,34,568. The API still sends two decimals, and records saved before whole Taka
 * may carry paisa: Intl rounds the exact string half up (away from zero), never through a float.
 */
export function formatMoney(value: NumericInput, locale: Locale): string {
  const digits = formatNumber(absolute(value), locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  // "-0.40" rounds to nothing: no minus sign in front of a zero.
  const zero = /^[0০]+$/.test(digits);
  return `${isNegative(value) && !zero ? '-' : ''}${TAKA}${digits}`;
}

/** A dashboard headline amount: ৳ 3,25,750 (whole Taka, with a space after the sign). */
export function formatMoneyRounded(value: NumericInput, locale: Locale): string {
  const digits = formatNumber(absolute(value), locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return `${isNegative(value) ? '-' : ''}${TAKA} ${digits}`;
}

/** Quantities (bags, kg, …): up to `maxFractionDigits` decimals, none shown when whole. */
export function formatQuantity(value: NumericInput, locale: Locale, maxFractionDigits = 3): string {
  return formatNumber(value, locale, { maximumFractionDigits: maxFractionDigits });
}

export function formatDate(
  value: Date | string | number,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(intlTag[locale], { timeZone: TIME_ZONE, ...options }).format(date);
}

/** Today's date (YYYY-MM-DD) in the business time zone, e.g. a purchase date's default and max. */
export function businessToday(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD; the time zone decides which day it is (Dhaka after midnight).
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
}
