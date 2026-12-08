'use client';

import { ChartColumn } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { EmptyState } from '@/core/ui/empty-state';
import { cn } from '@/core/ui/cn';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { useFormat } from '@/core/i18n/use-format';
import { useSalesReport } from './api';
import { Money, useNameOf } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { ListSkeleton } from './skeletons';
import { ReportPrintLink } from './print/sheet';
import { defaultGroupBy, groupByParam, useBusinessDay, useSetFilters } from './shared';
import { ReportRangeFilter, useReportRange } from './report-range';
import { SALES_GROUP_BY, type SalesGroupBy } from './types';

/**
 * Active deliveries, one line each or grouped by date/customer/product/category (`report.view`).
 * A single day opens one line per delivery: the daily sales report.
 */
export function SalesReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const ts = useTranslations('dealership.reports.sales');
  const id = useId();
  const day = useBusinessDay();
  const format = useFormat();
  const nameOf = useNameOf();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam<SalesGroupBy>(
      params,
      'groupBy',
      SALES_GROUP_BY,
      defaultGroupBy<SalesGroupBy>(range.range, 'date'),
    ),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useSalesReport(slug, businessId, filters);

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;
  const groupLabel = (key: string, groupLabelText: string) =>
    data.groupBy === 'date' ? day(key) : groupLabelText;
  const lines = data.groupBy === 'transaction';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          {label(`${id}-groupBy`, t('common.groupBy'))}
          <select
            id={`${id}-groupBy`}
            value={filters.groupBy}
            onChange={(e) => setFilters({ groupBy: e.target.value })}
            className={inputClass}
          >
            {SALES_GROUP_BY.map((g) => (
              <option key={g} value={g}>
                {ts(`groupBy.${g}`)}
              </option>
            ))}
          </select>
        </div>
        <ReportRangeFilter state={range} />
        <ReportPrintLink />
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={ChartColumn}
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
                  {lines ? (
                    <>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t('columns.date')}
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t('columns.number')}
                      </th>
                    </>
                  ) : null}
                  <th scope="col" className="px-4 py-3 font-medium">
                    {lines ? t('columns.customer') : ts('columns.group')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {ts('columns.quantity')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {ts('columns.amount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.key} className="border-b border-border last:border-0">
                    {lines ? (
                      <>
                        <td className="px-4 py-3 whitespace-nowrap">{day(row.date ?? '')}</td>
                        <th scope="row" className="px-4 py-3 font-mono font-medium">
                          {row.code}
                        </th>
                        <td className="px-4 py-3">{row.customer ? nameOf(row.customer) : '—'}</td>
                      </>
                    ) : (
                      <th scope="row" className="px-4 py-3 font-medium">
                        {groupLabel(row.key, row.label)}
                      </th>
                    )}
                    <td className="px-4 py-3 text-right tabular-nums">
                      {format.quantity(row.quantity)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <Money value={row.amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <th scope="row" className="px-4 py-3" colSpan={lines ? 3 : 1}>
                    {t('common.total')}
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {format.quantity(data.totalQuantity)}
                  </td>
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
