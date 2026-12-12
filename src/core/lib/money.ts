import { toLatinDigits } from './phone';

/**
 * Money is a STRING end to end (docs/API.md §1): never parsed into a JavaScript number, never
 * calculated in the browser. What a person types is whole Taka (owner, 2026-12-08): "570", or
 * "570.00"; paisa is refused, as jesan-api `src/core/common/money.ts` refuses it.
 */
export const MONEY_PATTERN = /^\d{1,12}(\.0{1,2})?$/;
export const SIGNED_MONEY_PATTERN = /^-?\d{1,12}(\.0{1,2})?$/;
/**
 * What the API sends back: always two decimals ("570.00"), and records saved before whole Taka
 * may still carry paisa ("570.50"). Use this to recognise an amount, never to validate input.
 */
export const API_MONEY_PATTERN = /^-?\d{1,12}(\.\d{1,2})?$/;

/** What the user typed → what the API expects: trimmed, Latin digits, no thousands commas. */
export function cleanMoneyInput(value: string): string {
  return toLatinDigits(value).trim().replace(/[,\s]/g, '');
}

/**
 * Is a typed amount acceptable? Whole Taka, or, when correcting a record saved before whole Taka,
 * the record's own amount left as it was (only changed fields are sent, so it never reaches the
 * API again).
 */
export function acceptsMoney(value: string, original?: string | null, signed = false): boolean {
  if ((signed ? SIGNED_MONEY_PATTERN : MONEY_PATTERN).test(value)) return true;
  return original !== undefined && original !== null && sameMoney(value, original);
}

/** Negative balance = advance. Decided from the sign character, not by number conversion. */
export function isNegativeMoney(value: string): boolean {
  return value.trim().startsWith('-');
}

export function absoluteMoney(value: string): string {
  return value.trim().replace(/^-/, '');
}

/**
 * Two money strings mean the same amount ("570" vs "570.00")? Compared as text after
 * normalizing the decimals, so a PATCH only sends real changes. No float involved.
 */
export function sameMoney(a: string | null | undefined, b: string | null | undefined): boolean {
  const norm = (v: string | null | undefined) => {
    if (v === null || v === undefined || v.trim() === '') return null;
    const t = v.trim();
    const sign = t.startsWith('-') ? '-' : '';
    const [int = '', frac = ''] = absoluteMoney(t).split('.');
    return `${sign}${int.replace(/^0+(?=\d)/, '')}.${(frac + '00').slice(0, 2)}`;
  };
  return norm(a) === norm(b);
}

/** "12.345" → { units: 12345n, scale: 3 } (non-negative decimal strings only). */
function toScaled(value: string): { units: bigint; scale: number } {
  const [int = '0', frac = ''] = value.trim().split('.');
  return { units: BigInt(`${int || '0'}${frac}`), scale: frac.length };
}

/** Scaled integer (in cents) → "1234.50". */
function centsToMoney(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const int = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}${int}.${frac}`;
}

/**
 * Quantity × unit price for DISPLAY ONLY (the server computes and stores the real total):
 * exact decimal arithmetic on BigInt, rounded half up to whole Taka like jesan-api
 * (2.5 × 1333 = 3332.5 → "3333.00"). Returns null when either input is not a valid
 * non-negative decimal.
 */
export function multiplyMoney(quantity: string, unitPrice: string): string | null {
  const decimal = /^\d+(\.\d+)?$/;
  if (!decimal.test(quantity.trim()) || !decimal.test(unitPrice.trim())) return null;
  const q = toScaled(quantity);
  const p = toScaled(unitPrice);
  const product = q.units * p.units; // scale q.scale + p.scale
  const divisor = 10n ** BigInt(q.scale + p.scale);
  const taka = product / divisor;
  const rest = product % divisor;
  return centsToMoney((rest * 2n >= divisor ? taka + 1n : taka) * 100n);
}

/** Sum of money strings ("570.00", "12.5") for display; null if any is invalid. */
export function sumMoney(values: readonly string[]): string | null {
  let total = 0n;
  for (const v of values) {
    const t = v.trim();
    if (!API_MONEY_PATTERN.test(t)) return null;
    const negative = t.startsWith('-');
    const [int = '0', frac = ''] = absoluteMoney(t).split('.');
    const cents = BigInt(int) * 100n + BigInt((frac + '00').slice(0, 2));
    total += negative ? -cents : cents;
  }
  return centsToMoney(total);
}

/**
 * Compares two money strings exactly (BigInt cents, no float): -1, 0 or 1; null if either is
 * not a valid amount. For showing a signal only; the server owns every real money rule.
 */
export function compareMoney(a: string, b: string): -1 | 0 | 1 | null {
  const diff = sumMoney([a, b.trim().startsWith('-') ? absoluteMoney(b) : `-${b.trim()}`]);
  if (diff === null) return null;
  if (diff === '0.00') return 0;
  return diff.startsWith('-') ? -1 : 1;
}
