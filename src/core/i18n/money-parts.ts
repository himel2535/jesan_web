import {
  API_MONEY_PATTERN,
  absoluteMoney,
  cleanMoneyInput,
  isNegativeMoney,
} from '@/core/lib/money';

export interface MoneyParts {
  negative: boolean;
  /** Digit strings; `null` when that part is nothing ("2 crore 5 thousand" has no lakh). */
  crore: string | null;
  lakh: string | null;
  thousand: string | null;
  /** What is left below a thousand, with paisa when an old record still carries some. */
  rest: string | null;
}

/**
 * What a person typed, cut into crore / lakh / thousand so a long amount can be read at a glance.
 * Text only, never a number. `null` while it is not a valid amount, and below a thousand, where
 * the digits already say it.
 */
export function moneyParts(typed: string): MoneyParts | null {
  const value = cleanMoneyInput(typed);
  if (!API_MONEY_PATTERN.test(value)) return null;
  const [whole = '', frac = ''] = absoluteMoney(value).split('.');
  const int = whole.replace(/^0+/, '');
  if (int.length < 4) return null;

  const part = (from: number, to?: number) => int.slice(from, to).replace(/^0+/, '') || null;
  const below = part(-3);
  const paisa = /[1-9]/.test(frac) ? frac.padEnd(2, '0') : null;
  return {
    negative: isNegativeMoney(value),
    crore: int.length > 7 ? part(0, -7) : null,
    lakh: int.length > 5 ? part(-7, -5) : null,
    thousand: part(-5, -3),
    rest: paisa ? `${below ?? '0'}.${paisa}` : below,
  };
}
