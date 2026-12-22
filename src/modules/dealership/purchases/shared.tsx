'use client';

import { useMemo } from 'react';
import { businessToday } from '@/core/i18n/format';
import { useDynamicT } from '@/core/i18n/use-dynamic-t';
import { currentFiscalYearRange } from '../fiscal-period';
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

/** A date well before any real business can have data; "total" uses it as the lifetime window. */
const LIFETIME_FROM = '2000-01-01';

function isoOf(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
}

export interface PurchaseSummaryRanges {
  total: { from: string; to: string };
  today: { from: string; to: string };
  thisMonth: { from: string; to: string };
  /** 1 July of the current fiscal year to today. */
  thisFiscalYear: { from: string; to: string };
}

/**
 * The four fixed date windows the Purchases KPI cards need, anchored on the business's "today"
 * (Dhaka time). Memoized so the four summary queries don't re-fire every render.
 */
export function usePurchaseSummaryRanges(): PurchaseSummaryRanges {
  const today = useMemo(() => businessToday(), []);
  return useMemo(() => {
    const y = Number(today.slice(0, 4));
    const m = Number(today.slice(5, 7));
    return {
      total: { from: LIFETIME_FROM, to: today },
      today: { from: today, to: today },
      thisMonth: { from: isoOf(y, m - 1, 1), to: today },
      thisFiscalYear: currentFiscalYearRange(today),
    };
  }, [today]);
}
