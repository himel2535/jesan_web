'use client';

import { ArrowDownLeft, ArrowUpRight, BookOpen, Scale, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { ListSkeleton } from '@/core/ui/skeleton';
import { inputClass } from '@/core/ui/text-field';
import { FilterBar, KpiGrid, KpiStat, flowClass, table } from '../capital/ui';
import { dateParam, useBusinessDay, useSetFilters } from '../expenses/shared';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useMethodLabel } from '../sales/shared';
import { useAccountStatement } from './api';
import { accountText } from './label';

/** One account's money in and out over a period, to hold against the bank's own statement. */
export function StatementView({
  slug,
  businessId,
  accountId,
}: {
  slug: string;
  businessId: string;
  accountId: string;
}) {
  const t = useTranslations('dealership.bankAccounts.statement');
  const tl = useTranslations('dealership.accounts.ledger');
  const id = useId();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const filters = {
    from: dateParam(params, 'from'),
    to: dateParam(params, 'to'),
    page: parsePageParam(params.get('page')),
  };
  const query = useAccountStatement(slug, businessId, accountId, filters);

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;

  const dateInput = (key: 'from' | 'to', value: string) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="mb-1.5 block text-sm font-medium text-fg">
        {t(key)}
      </label>
      <input
        id={`${id}-${key}`}
        type="date"
        value={value}
        onChange={(e) => setFilters({ [key]: e.target.value || undefined })}
        className={inputClass}
      />
    </div>
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-1.5">
        <p className="font-medium">{accountText(data.account)}</p>
        <Link
          href={`/b/${encodeURIComponent(slug)}/bank-accounts`}
          prefetch={false}
          className="inline-flex min-h-10 items-center text-sm font-medium underline"
        >
          {t('back')}
        </Link>
      </div>
      <FilterBar>
        {dateInput('from', data.from)}
        {dateInput('to', data.to)}
      </FilterBar>
      <KpiGrid>
        <KpiStat
          hue="blue"
          icon={Wallet}
          label={t('opening')}
          value={<Money value={data.openingBalance} />}
        />
        <KpiStat
          hue="green"
          icon={ArrowDownLeft}
          label={t('totalIn')}
          value={<Money value={data.totalIn} />}
        />
        <KpiStat
          hue="orange"
          icon={ArrowUpRight}
          label={t('totalOut')}
          value={<Money value={data.totalOut} />}
        />
        <KpiStat
          hue="purple"
          icon={Scale}
          label={t('closing')}
          value={<Money value={data.closingBalance} />}
        />
      </KpiGrid>
      {data.items.length === 0 ? (
        <EmptyState icon={BookOpen} title={t('empty')} />
      ) : (
        <>
          <div
            className={cn(table.wrap, query.isPlaceholderData && 'opacity-60')}
            aria-busy={query.isFetching}
          >
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th scope="col" className={table.th}>
                    {tl('col.date')}
                  </th>
                  <th scope="col" className={table.th}>
                    {tl('col.type')}
                  </th>
                  <th scope="col" className={table.th}>
                    {tl('col.method')}
                  </th>
                  <th scope="col" className={cn(table.th, 'text-right')}>
                    {t('totalIn')}
                  </th>
                  <th scope="col" className={cn(table.th, 'text-right')}>
                    {t('totalOut')}
                  </th>
                  <th scope="col" className={table.th}>
                    {tl('col.note')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} className={table.row}>
                    <td className="px-4 py-3 whitespace-nowrap">{day(item.entryDate)}</td>
                    <td className="px-4 py-3">{tl(`types.${item.type}`)}</td>
                    <td className="px-4 py-3">{item.method ? methodLabel(item.method) : ''}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {item.direction === 'in' ? (
                        <Money value={item.amount} className={flowClass.in} />
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {item.direction === 'out' ? (
                        <Money value={item.amount} className={flowClass.out} />
                      ) : null}
                    </td>
                    <td className="max-w-48 truncate px-4 py-3 text-fg-muted">{item.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
        </>
      )}
    </div>
  );
}
