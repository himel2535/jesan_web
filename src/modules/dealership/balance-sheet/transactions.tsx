'use client';

import { ArrowDownCircle, ArrowUpCircle, ChartColumn, Receipt, ShoppingCart } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/core/ui/cn';
import { Pagination } from '@/core/ui/pagination';
import { parsePageParam } from '@/core/ui/pagination-logic';
import { Skeleton } from '@/core/ui/skeleton';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useBusinessDay, useSetFilters } from '../capital/shared';
import { useBalanceTransactions } from './api';
import { panelClass } from './statement';
import { TRANSACTION_KINDS, type TransactionKind, type TransactionList } from './types';
import type { Period } from './period';

const TONE = {
  in: {
    icon: ArrowDownCircle,
    head: 'bg-[var(--dash-green-card-bg)]',
    mark: 'text-[var(--dash-success)]',
  },
  out: {
    icon: ArrowUpCircle,
    head: 'bg-[var(--dash-pink-card-bg)]',
    mark: 'text-[var(--dash-danger)]',
  },
  sales: {
    icon: Receipt,
    head: 'bg-[var(--dash-blue-card-bg)]',
    mark: 'text-[var(--dash-blue-accent)]',
  },
  purchases: {
    icon: ShoppingCart,
    head: 'bg-[var(--dash-purple-card-bg)]',
    mark: 'text-[var(--dash-purple-accent)]',
  },
} as const;

/** One list of the period's records: 10 a page, with the total of every page. */
function TransactionPanel({
  slug,
  businessId,
  list,
  group,
  period,
  param,
}: {
  slug: string;
  businessId: string;
  list: TransactionList;
  group: TransactionKind;
  period: Period;
  param: 'inPage' | 'outPage';
}) {
  const t = useTranslations('dealership.balanceSheet.records');
  const day = useBusinessDay();
  const params = useSearchParams();
  const query = useBalanceTransactions(slug, businessId, {
    list,
    group,
    from: period.from,
    to: period.to,
    page: parsePageParam(params.get(param)),
  });
  const tone = TONE[list];
  const Icon = tone.icon;
  const title = t(`lists.${list}`);
  const cell = 'px-3 py-1.5 text-left';

  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col overflow-hidden rounded-card border border-[var(--dash-border)]"
    >
      <h3 className={cn('flex items-center gap-2 px-3 py-2 text-sm font-semibold', tone.head)}>
        <Icon aria-hidden className={cn('size-4', tone.mark)} />
        {title}
      </h3>
      {query.isPending ? (
        <Skeleton className="m-3 h-32" />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <p className="px-3 py-6 text-center text-sm text-[var(--dash-fg-muted)]">{t('empty')}</p>
      ) : (
        <>
          <div
            className={cn('overflow-x-auto', query.isPlaceholderData && 'opacity-60')}
            aria-busy={query.isFetching}
          >
            <table className="w-full text-[13px]">
              <thead className="text-xs text-[var(--dash-fg-muted)]">
                <tr className="border-b border-[var(--dash-border)]">
                  <th scope="col" className={cn(cell, 'font-medium')}>
                    {t('date')}
                  </th>
                  <th scope="col" className={cn(cell, 'font-medium')}>
                    {t('type')}
                  </th>
                  <th scope="col" className={cn(cell, 'font-medium')}>
                    {t('party')}
                  </th>
                  <th scope="col" className={cn(cell, 'hidden font-medium sm:table-cell')}>
                    {t('reference')}
                  </th>
                  <th scope="col" className="px-3 py-1.5 text-right font-medium">
                    {t('amount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((item) => (
                  <tr key={item.id} className="border-b border-[var(--dash-border)]">
                    <td className={cn(cell, 'whitespace-nowrap')}>{day(item.date)}</td>
                    <td className={cell}>{t(`types.${item.type}`)}</td>
                    <td className={cell}>
                      {item.party ?? '—'}
                      <span className="block font-mono text-xs text-[var(--dash-fg-muted)] sm:hidden">
                        {item.reference}
                      </span>
                    </td>
                    <td className={cn(cell, 'hidden font-mono whitespace-nowrap sm:table-cell')}>
                      {item.reference ?? '—'}
                    </td>
                    <td className="px-3 py-1.5 text-right whitespace-nowrap">
                      <Money value={item.amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {query.data ? (
        <div className={cn('mt-auto px-3 pt-2', tone.head)}>
          <p className="flex justify-between gap-3 text-sm font-bold">
            <span>{t('total')}</span>
            <Money value={query.data.totalAmount} />
          </p>
          <div className="print:hidden">
            {query.data.total > 0 ? (
              <Pagination
                totalItems={query.data.total}
                pageSize={query.data.pageSize}
                param={param}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/** What was delivered and bought in the period, whether or not money moved. */
function NonCashTotals({
  slug,
  businessId,
  period,
}: {
  slug: string;
  businessId: string;
  period: Period;
}) {
  const t = useTranslations('dealership.balanceSheet.records');
  const shared = { group: 'all', from: period.from, to: period.to, page: 1 } as const;
  const sales = useBalanceTransactions(slug, businessId, { list: 'sales', ...shared });
  const purchases = useBalanceTransactions(slug, businessId, { list: 'purchases', ...shared });
  if (!sales.data || !purchases.data) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--dash-border)] px-3 py-2 text-sm">
      <ChartColumn aria-hidden className="size-4 text-[var(--dash-blue-accent)]" />
      <span className="font-semibold">{t('nonCash')}</span>
      <span>
        {t('types.sale')}: <Money value={sales.data.totalAmount} />
      </span>
      <span>
        {t('types.purchase')}: <Money value={purchases.data.totalAmount} />
      </span>
    </p>
  );
}

export function Transactions({
  slug,
  businessId,
  period,
}: {
  slug: string;
  businessId: string;
  period: Period;
}) {
  const t = useTranslations('dealership.balanceSheet.records');
  const params = useSearchParams();
  const setFilters = useSetFilters();
  const kind = TRANSACTION_KINDS.find((k) => k === params.get('kind')) ?? 'all';
  const single = kind === 'sales' || kind === 'purchases';

  return (
    <section className={cn(panelClass, 'overflow-hidden')}>
      <h2 className="flex items-center gap-2 px-3 pt-3 text-base font-semibold">
        <Receipt aria-hidden className="size-4 text-[var(--dash-blue-accent)]" />
        {t('title')}
      </h2>
      <div role="group" aria-label={t('filter')} className="flex flex-wrap gap-2 p-3 print:hidden">
        {TRANSACTION_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() =>
              setFilters({
                kind: k === 'all' ? undefined : k,
                inPage: undefined,
                outPage: undefined,
              })
            }
            className={cn(
              'min-h-10 rounded-full border px-4 text-sm font-medium',
              kind === k
                ? 'border-[var(--dash-blue-accent)] bg-[var(--dash-blue-card-bg)]'
                : 'border-[var(--dash-border)] text-[var(--dash-fg-muted)]',
            )}
          >
            {t(`kinds.${k}`)}
          </button>
        ))}
      </div>
      <div className={cn('grid gap-3 px-3 pb-3', !single && 'xl:grid-cols-2')}>
        {kind === 'sales' || kind === 'purchases' ? (
          <TransactionPanel
            key={kind}
            slug={slug}
            businessId={businessId}
            list={kind}
            group="all"
            period={period}
            param="inPage"
          />
        ) : (
          <>
            <TransactionPanel
              slug={slug}
              businessId={businessId}
              list="in"
              group={kind}
              period={period}
              param="inPage"
            />
            <TransactionPanel
              slug={slug}
              businessId={businessId}
              list="out"
              group={kind}
              period={period}
              param="outPage"
            />
          </>
        )}
      </div>
      <NonCashTotals slug={slug} businessId={businessId} period={period} />
    </section>
  );
}
