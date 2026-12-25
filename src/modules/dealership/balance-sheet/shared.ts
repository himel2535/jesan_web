'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { businessToday } from '@/core/i18n/format';
import { PERIOD_VIEWS, anchorDate, periodOf } from './period';
import type { StatementRow } from './statement';
import type { BalanceSheet, BalanceSnapshot } from './types';

/** What the URL asks for: day, month or year, which one, and whether to compare it. */
export function useBalancePeriod() {
  const params = useSearchParams();
  const today = useMemo(() => businessToday(), []);
  const view = PERIOD_VIEWS.find((v) => v === params.get('view')) ?? 'monthly';
  const date = anchorDate(params.get('date'), today);
  const compare = params.get('compare') !== '0';
  return { today, view, date, compare, period: periodOf(view, date, today) };
}

/** The two sides of the sheet, line by line; the page and the printed sheet show the same. */
export function useBalanceSides() {
  const t = useTranslations('dealership.balanceSheet');
  // Without a sheet yet: the same lines, with no amounts in them.
  return (sheet: BalanceSheet | undefined) => {
    const { current, previous, change } = sheet ?? {};
    const row = <K extends string>(
      key: K,
      label: string,
      now: Record<K, string> | undefined,
      then: Record<K, string> | undefined,
      moved: Record<K, string> | undefined,
    ): StatementRow => ({
      key,
      label,
      current: now?.[key],
      previous: then?.[key],
      change: moved?.[key],
    });
    const asset = (key: keyof BalanceSnapshot['assets']) =>
      row(key, t(`assets.${key}`), current?.assets, previous?.assets, change?.assets);
    const liability = (key: keyof BalanceSnapshot['liabilities']) =>
      row(
        key,
        t(`liabilities.${key}`),
        current?.liabilities,
        previous?.liabilities,
        change?.liabilities,
      );
    const equity = (key: keyof BalanceSnapshot['equity']) =>
      row(key, t(`equity.${key}`), current?.equity, previous?.equity, change?.equity);
    return {
      assets: {
        title: t('assets.title'),
        rows: (
          [
            'cash',
            'bankMobile',
            'stock',
            'customerReceivable',
            'supplierAdvance',
            'interBusinessReceivable',
          ] as const
        ).map(asset),
        total: asset('total'),
        note: current?.costComplete !== false ? undefined : t('costIncomplete'),
      },
      liabilities: {
        title: t('liabilities.title'),
        rows: [
          ...(
            [
              'supplierPayable',
              'customerAdvance',
              'interBusinessPayable',
              'bankLoan',
              'bankOverdraft',
            ] as const
          ).map(liability),
          equity('capital'),
          equity('retained'),
        ],
        total: {
          key: 'total',
          label: t('liabilities.total'),
          current: current?.liabilitiesAndEquity,
          previous: previous?.liabilitiesAndEquity,
          change: change?.liabilitiesAndEquity,
        } satisfies StatementRow,
      },
    };
  };
}
