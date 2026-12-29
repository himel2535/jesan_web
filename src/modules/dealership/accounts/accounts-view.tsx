'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FilterBar, FilterDate } from '@/core/ui/filter-bar';
import { useId } from 'react';
import { businessToday } from '@/core/i18n/format';
import { LoadError } from '../master-data/shared/states';
import { currentFiscalYearRange } from '../fiscal-period';
import { useAccountsSummary } from './api';
import { LedgerTable } from './ledger-table';
import { LIFETIME_FROM, dateParam, useSetFilters } from './shared';
import { SummaryCards, SummaryCardsSkeleton } from './summary-cards';

export function AccountsView({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.accounts.page');
  const id = useId();
  const setFilters = useSetFilters();
  const params = useSearchParams();

  // The page opens on the fiscal year, not the current month: the months the owner typed in
  // Opening Balance sit earlier in the year, and on a current-month window they were invisible
  // on first view. `?from=` / `?to=` (e.g. a dashboard card's link) still win.
  const fiscalYear = currentFiscalYearRange();
  const from = dateParam(params, 'from') ?? fiscalYear.from;
  const to = dateParam(params, 'to') ?? fiscalYear.to;

  const summary = useAccountsSummary(slug, businessId, { from, to });

  return (
    <div className="space-y-2">
      <FilterBar
        search={
          <div className="flex gap-2">
            <FilterDate
              id={`${id}-from`}
              label={t('dateFrom')}
              value={from}
              max={to}
              className="flex-1 md:flex-none"
              chip={false}
              onChange={(from) => setFilters({ from })}
            />
            <FilterDate
              id={`${id}-to`}
              label={t('dateTo')}
              value={to}
              min={from}
              className="flex-1 md:flex-none"
              chip={false}
              onChange={(to) => setFilters({ to })}
            />
          </div>
        }
        action={
          <>
            <button
              type="button"
              onClick={() => setFilters(currentFiscalYearRange())}
              className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-muted"
            >
              {t('fiscalYear')}
            </button>
            <button
              type="button"
              onClick={() => setFilters({ from: LIFETIME_FROM, to: businessToday() })}
              className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-muted"
            >
              {t('lifetime')}
            </button>
          </>
        }
      />

      {summary.isPending ? (
        <SummaryCardsSkeleton />
      ) : summary.isError ? (
        <LoadError error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <SummaryCards summary={summary.data} />
      )}

      <LedgerTable slug={slug} businessId={businessId} />
    </div>
  );
}
