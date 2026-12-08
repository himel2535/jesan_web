'use client';

import { HandCoins } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';
import type { Locale } from '@/core/i18n/config';
import { useFormat } from '@/core/i18n/use-format';
import { EmptyState } from '@/core/ui/empty-state';
import { cn } from '@/core/ui/cn';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { useCommissionReport } from './api';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { ListSkeleton } from './skeletons';
import { ReportPrintLink } from './print/sheet';
import { defaultGroupBy, groupByParam, useBusinessDay, useSetFilters } from './shared';
import { monthName, ReportRangeFilter, useReportRange } from './report-range';
import { COMMISSION_REPORT_GROUP_BY, type CommissionReportGroupBy } from './types';

/** Commission received, one line each or by date or month (owner-only: `commission.view`). */
export function CommissionReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tm = useTranslations('dealership.reports.commission');
  const id = useId();
  const day = useBusinessDay();
  const locale = useLocale() as Locale;
  const format = useFormat();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam<CommissionReportGroupBy>(
      params,
      'groupBy',
      COMMISSION_REPORT_GROUP_BY,
      defaultGroupBy<CommissionReportGroupBy>(range.range, 'date'),
    ),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useCommissionReport(slug, businessId, filters);

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;
  const lines = data.groupBy === 'transaction';
  const groupName = (key: string) =>
    data.groupBy === 'month' ? monthName(key.slice(0, 7), locale) : day(key);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`${id}-groupBy`} className="mb-1.5 block text-sm font-medium text-fg">
            {t('common.groupBy')}
          </label>
          <select
            id={`${id}-groupBy`}
            value={filters.groupBy}
            onChange={(e) => setFilters({ groupBy: e.target.value })}
            className={inputClass}
          >
            {COMMISSION_REPORT_GROUP_BY.map((g) => (
              <option key={g} value={g}>
                {tm(`groupBy.${g}`)}
              </option>
            ))}
          </select>
        </div>
        <ReportRangeFilter state={range} />
        <ReportPrintLink />
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title={t('common.emptyTitle')}
          description={t('common.emptyDescription')}
        />
      ) : (
        <>
          <div
            className={cn(
              'overflow-x-auto rounded-card border border-border bg-surface',
              query.isPlaceholderData && 'opacity-60',
            )}
            aria-busy={query.isFetching}
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {lines ? t('columns.date') : tm('columns.group')}
                  </th>
                  <th scope="col" className={cn('px-4 py-3 font-medium', !lines && 'text-right')}>
                    {lines ? tm('columns.note') : tm('columns.count')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {tm('columns.amount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.key} className="border-b border-border last:border-0">
                    <th scope="row" className="px-4 py-3 font-medium whitespace-nowrap">
                      {lines ? day(row.date ?? '') : groupName(row.key)}
                    </th>
                    {lines ? (
                      <td className="px-4 py-3">{row.note ?? '—'}</td>
                    ) : (
                      <td className="px-4 py-3 text-right tabular-nums">
                        {format.number(row.count)}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right tabular-nums">
                      <Money value={row.amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <th scope="row" className="px-4 py-3" colSpan={2}>
                    {t('common.total')}
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <Money value={data.totalAmount} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
        </>
      )}
    </div>
  );
}
