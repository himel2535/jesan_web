'use client';

import { useTranslations } from 'next-intl';
import { ApiError } from '@/core/api/errors';
import { useFormat } from '@/core/i18n/use-format';

/**
 * 409 SUPPLIER_DUE_TOO_LARGE carries the limit, the due now and the due after (docs/API.md §10),
 * but only for someone who may see supplier dues. Returns null without them, and for any other
 * error, so the caller falls back to the code's general message.
 */
export function useSupplierDueMessage() {
  const t = useTranslations('dealership.purchases');
  const format = useFormat();
  return (error: unknown): string | null => {
    if (!(error instanceof ApiError) || error.code !== 'SUPPLIER_DUE_TOO_LARGE') return null;
    const details = error.body?.details as Record<string, unknown> | undefined;
    const { creditLimit, currentBalance, balanceAfter } = details ?? {};
    return typeof creditLimit === 'string' &&
      typeof currentBalance === 'string' &&
      typeof balanceAfter === 'string'
      ? t('supplierDueTooLarge', {
          limit: format.money(creditLimit),
          due: format.money(currentBalance),
          after: format.money(balanceAfter),
        })
      : null;
  };
}
