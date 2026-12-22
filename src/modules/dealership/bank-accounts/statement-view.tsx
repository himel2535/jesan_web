'use client';

import { BookOpen } from 'lucide-react';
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

  const figure = (label: string, value: string) => (
    <div className="rounded-card border border-border bg-surface p-4">
      <dt className="text-sm text-fg-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">
        <Money value={value} />
      </dd>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="font-medium">{accountText(data.account)}</p>
        <Link
          href={`/b/${encodeURIComponent(slug)}/bank-accounts`}
          prefetch={false}
          className="inline-flex min-h-10 items-center text-sm font-medium underline"
        >
          {t('back')}
        </Link>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {dateInput('from', data.from)}
        {dateInput('to', data.to)}
      </div>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {figure(t('opening'), data.openingBalance)}
        {figure(t('totalIn'), data.totalIn)}
        {figure(t('totalOut'), data.totalOut)}
        {figure(t('closing'), data.closingBalance)}
      </dl>
      {data.items.length === 0 ? (
        <EmptyState icon={BookOpen} title={t('empty')} />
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
                    {tl('col.date')}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {tl('col.type')}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {tl('col.method')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {t('totalIn')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {t('totalOut')}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {tl('col.note')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 whitespace-nowrap">{day(item.entryDate)}</td>
                    <td className="px-4 py-3">{tl(`types.${item.type}`)}</td>
                    <td className="px-4 py-3">{item.method ? methodLabel(item.method) : ''}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {item.direction === 'in' ? <Money value={item.amount} /> : null}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {item.direction === 'out' ? <Money value={item.amount} /> : null}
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
