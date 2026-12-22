'use client';

import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney } from '@/core/lib/money';

/** A record's number, stamped when the record was voided (its amount is in no total). */
export function Code({ code, status }: { code: string | null; status?: string }) {
  const tp = useTranslations('print');
  return (
    <span className="whitespace-nowrap">
      {code ?? '—'}
      {status === 'void' ? (
        <strong className="ml-1 text-doc-danger">({tp('voidStamp')})</strong>
      ) : null}
    </span>
  );
}

/** A balance on paper; below zero it is an advance, printed as a positive amount with the word. */
export function useBalanceText() {
  const t = useTranslations('dealership.statements');
  const format = useFormat();
  return (value: string) =>
    isNegativeMoney(value)
      ? `${format.money(absoluteMoney(value))} (${t('advance')})`
      : format.money(value);
}
