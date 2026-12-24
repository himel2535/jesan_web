'use client';

import { useDynamicT } from '@/core/i18n/use-dynamic-t';
import { accountText } from '../bank-accounts/label';
import type { AccountRef } from '../bank-accounts/types';

/** "cash" → "Cash" etc., falling back to the raw key for a method with no translation. */
export function useSupplierMethodLabel() {
  const dt = useDynamicT();
  // With an account: "Bank · DBBL ••7890".
  return (method: string, account?: AccountRef | null) => {
    const label = dt(`dealership.purchases.methodNames.${method}`, method);
    return account ? `${label} · ${accountText(account)}` : label;
  };
}
