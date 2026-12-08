'use client';

import { ShoppingCart } from 'lucide-react';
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
import { usePurchasesReport } from './api';
import { Money, useNameOf } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { ListSkeleton } from './skeletons';
import { ReportPrintLink } from './print/sheet';
import { defaultGroupBy, groupByParam, useBusinessDay, useSetFilters } from './shared';
import { monthName, ReportRangeFilter, useReportRange } from './report-range';
import { PURCHASES_REPORT_GROUP_BY, type PurchasesReportGroupBy } from './types';

/**
 * Active purchases, one line each or grouped by date, month, supplier or product (`report.view`
 * + `purchase.view`). The money column exists only when the API sends it (`product.cost.view`).
 */
export function PurchasesReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tp = useTranslations('dealership.reports.purchases');
  const id = useId();
  const day = useBusinessDay();
  const locale = useLocale() as Locale;
  const format = useFormat();
  const nameOf = useNameOf();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam<PurchasesReportGroupBy>(
      params,
      'groupBy',
      PURCHASES_REPORT_GROUP_BY,
      defaultGroupBy<PurchasesReportGroupBy>(range.range, 'date'),
    ),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = usePurchasesReport(slug, businessId, filters);

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;
  const lines = data.groupBy === 'transaction';
  const showAmount = data.totalAmount !== undefined;
  const groupName = (key: string, label: string) =>
    data.groupBy === 'date'
      ? day(key)
      : data.groupBy === 'month'
        ? monthName(label.slice(0, 7), locale)
        : label;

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
            {PURCHASES_REPORT_GROUP_BY.map((g) => (
              <option key={g} value={g}>
                {tp(`groupBy.${g}`)}
              </option>
            ))}
          </select>
        </div>
        <ReportRangeFilter state={range} />
        <ReportPrintLink />
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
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
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t('columns.supplier')}
                      </th>
                    </>
                  ) : (
                    <>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {tp('columns.group')}
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        {tp('columns.count')}
                      </th>
                    </>
                  )}
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {tp('columns.quantity')}
                  </th>
                  {showAmount ? (
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      {tp('columns.amount')}
                    </th>
                  ) : null}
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
                        <td className="px-4 py-3">{row.supplier ? nameOf(row.supplier) : '—'}</td>
                      </>
                    ) : (
                      <>
                        <th scope="row" className="px-4 py-3 font-medium">
                          {groupName(row.key, row.label)}
                        </th>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {format.number(row.count)}
                        </td>
                      </>
                    )}
                    <td className="px-4 py-3 text-right tabular-nums">
                      {format.quantity(row.quantity)}
                    </td>
                    {showAmount ? (
                      <td className="px-4 py-3 text-right tabular-nums">
                        {row.amount === undefined ? '—' : <Money value={row.amount} />}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <th scope="row" className="px-4 py-3" colSpan={lines ? 3 : 1}>
                    {t('common.total')}
                  </th>
                  {lines ? null : (
                    <td className="px-4 py-3 text-right tabular-nums">
                      {format.number(data.totalCount)}
                    </td>
                  )}
                  <td className="px-4 py-3 text-right tabular-nums">
                    {format.quantity(data.totalQuantity)}
                  </td>
                  {data.totalAmount !== undefined ? (
                    <td className="px-4 py-3 text-right tabular-nums">
                      <Money value={data.totalAmount} />
                    </td>
                  ) : null}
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
