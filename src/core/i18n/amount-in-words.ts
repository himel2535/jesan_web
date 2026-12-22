import { absoluteMoney, isNegativeMoney } from '@/core/lib/money';
import type { Locale } from './config';

/**
 * A money string said in words, for a printed voucher: South Asian counting (thousand, lakh,
 * crore) in both languages. It only spells the digits the API sent (BigInt, never a float); the
 * currency and "only" wording around it comes from the message files.
 */
const EN_ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const EN_TENS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
];

/** Bangla has its own word for every number below a hundred. */
const BN_BELOW_100 = (
  'শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ ' +
  'এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ ' +
  'একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ ঊনত্রিশ ত্রিশ ' +
  'একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ চল্লিশ ' +
  'একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ ' +
  'একান্ন বায়ান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট ষাট ' +
  'একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর ' +
  'একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি আশি ' +
  'একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি ঊননব্বই নব্বই ' +
  'একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই'
).split(' ');

const WORDS = {
  en: {
    below100: (n: number) =>
      n < 20
        ? EN_ONES[n]!
        : [EN_TENS[Math.floor(n / 10)], n % 10 ? EN_ONES[n % 10] : ''].filter(Boolean).join('-'),
    hundred: (n: number) => `${EN_ONES[n]!} hundred`,
    thousand: 'thousand',
    lakh: 'lakh',
    crore: 'crore',
  },
  bn: {
    below100: (n: number) => BN_BELOW_100[n]!,
    hundred: (n: number) => `${BN_BELOW_100[n]!}শত`,
    thousand: 'হাজার',
    lakh: 'লক্ষ',
    crore: 'কোটি',
  },
} as const;

function spell(value: bigint, locale: Locale): string {
  const w = WORDS[locale];
  const parts: string[] = [];
  const crore = value / 10_000_000n;
  // Above a hundred crore the crore count is itself spelled the same way.
  if (crore > 0n) parts.push(`${spell(crore, locale)} ${w.crore}`);
  let rest = Number(value % 10_000_000n);
  const lakh = Math.floor(rest / 100_000);
  rest %= 100_000;
  const thousand = Math.floor(rest / 1000);
  rest %= 1000;
  const hundred = Math.floor(rest / 100);
  rest %= 100;
  if (lakh) parts.push(`${w.below100(lakh)} ${w.lakh}`);
  if (thousand) parts.push(`${w.below100(thousand)} ${w.thousand}`);
  if (hundred) parts.push(w.hundred(hundred));
  if (rest) parts.push(w.below100(rest));
  return parts.join(' ') || w.below100(0);
}

export interface MoneyWords {
  negative: boolean;
  taka: string;
  /** `null` when the amount is whole. */
  paisa: string | null;
}

export function moneyInWords(value: string, locale: Locale): MoneyWords {
  const [int = '0', frac = ''] = absoluteMoney(value.trim()).split('.');
  const paisa = Number((frac + '00').slice(0, 2));
  return {
    negative: isNegativeMoney(value),
    taka: spell(BigInt(int), locale),
    paisa: paisa ? spell(BigInt(paisa), locale) : null,
  };
}
