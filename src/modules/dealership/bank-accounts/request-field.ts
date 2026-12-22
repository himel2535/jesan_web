'use client';

import type { RequestField } from '@/core/approvals/request-dialog';
import { useCurrentBusiness } from '@/core/auth/session-context';
import { useMethodLabel } from '../sales/shared';
import { usePaymentAccounts } from './api';
import { accountText } from './label';

/**
 * The account of a payment in a correction request: every active account, named with its kind
 * (the request may change the method too). Nothing when the business has no accounts.
 */
export function useAccountRequestField(
  key: 'accountId' | 'paymentAccountId',
  current: string | null,
  enabled: boolean,
): RequestField | null {
  const business = useCurrentBusiness();
  const methodLabel = useMethodLabel();
  const list = usePaymentAccounts(
    business?.slug ?? '',
    business?.id ?? '',
    enabled && Boolean(business),
  );
  const options = (list.data?.items ?? [])
    .filter((account) => account.isActive)
    .map((account) => ({
      value: account.id,
      label: `${methodLabel(account.channel)} · ${accountText(account)}`,
    }));
  if (!enabled || options.length === 0) return null;
  return { key, type: 'select', current, options };
}
