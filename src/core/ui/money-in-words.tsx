'use client';

import { useTranslations } from 'next-intl';
import { moneyParts } from '@/core/i18n/money-parts';
import { useFormat } from '@/core/i18n/use-format';

/**
 * Under a money input: the typed amount as "2 crore 50 lakh taka", so nobody has to count zeros
 * (owner, 2026-12-25). Put it right after the input, inside its `Field`. Shows nothing below a
 * thousand or while the text is not an amount. Only for money, never for quantities.
 */
export function MoneyInWords({ value }: { value: string }) {
  const t = useTranslations('common.moneyInWords');
  const format = useFormat();
  const parts = moneyParts(value);
  if (!parts) return null;

  const said = (['crore', 'lakh', 'thousand'] as const).flatMap((unit) => {
    const count = parts[unit];
    return count ? [t(unit, { count: format.number(count) })] : [];
  });
  if (parts.rest) {
    const decimals = parts.rest.includes('.') ? 2 : 0;
    said.push(format.number(parts.rest, { minimumFractionDigits: decimals }));
  }
  const amount = t('taka', { amount: said.join(' ') });
  return (
    <p className="text-sm font-medium text-fg tabular-nums" data-money-in-words>
      {parts.negative ? t('minus', { amount }) : amount}
    </p>
  );
}
