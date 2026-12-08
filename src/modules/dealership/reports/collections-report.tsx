'use client';

import { Wallet } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { EmptyState } from '@/core/ui/empty-state';
import { cn } from '@/core/ui/cn';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { useCollectionsReport } from './api';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useMethodLabel } from '../sales/shared';
import { ListSkeleton } from './skeletons';
import { groupByParam, useBusinessDay, useSetFilters } from './shared';
import { ReportRangeFilter, useReportRange } from './report-range';
import { COLLECTIONS_GROUP_BY, type CollectionsGroupBy } from './types';

/** Active collections, grouped by date or method (`report.view`). */
export function CollectionsReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tc = useTranslations('dealership.reports.collections');
  const id = useId();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam(params, 'groupBy', COLLECTIONS_GROUP_BY, 'date' as CollectionsGroupBy),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useCollectionsReport(slug, businessId, filters);

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;
  const groupLabel = (key: string) => (filters.groupBy === 'date' ? day(key) : methodLabel(key));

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
            {COLLECTIONS_GROUP_BY.map((g) => (
              <option key={g} value={g}>
                {tc(`groupBy.${g}`)}
              </option>
            ))}
          </select>
        </div>
        <ReportRangeFilter state={range} />
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={Wallet}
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
                    {tc('columns.group')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {tc('columns.count')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {tc('columns.amount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.key} className="border-b border-border last:border-0">
                    <th scope="row" className="px-4 py-3 font-medium">
                      {groupLabel(row.key)}
                    </th>
                    <td className="px-4 py-3 text-right tabular-nums">{row.count}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <Money value={row.amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <th scope="row" className="px-4 py-3">
                    {t('common.total')}
                  </th>
                  <td className="px-4 py-3" />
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
