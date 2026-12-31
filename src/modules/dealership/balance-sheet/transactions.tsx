'use client';

import { ArrowDownCircle, ArrowUpCircle, ChartColumn, Receipt, ShoppingCart } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/core/ui/cn';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { Skeleton } from '@/core/ui/skeleton';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useBusinessDay, useSetFilters } from '../capital/shared';
import { useBalanceTotals, useBalanceTransactions } from './api';
import { panelClass } from './statement';
import {
  TRANSACTION_KINDS,
  type BalanceTotals,
  type TransactionKind,
  type TransactionList,
} from './types';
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

type PageParam = 'inPage' | 'outPage';

/** One list of the period's records: 10 a page, with the total of every page. */
function TransactionPanel({
  list,
  query,
  param,
}: {
  list: TransactionList;
  query: ReturnType<typeof useBalanceTransactions>;
  param: PageParam;
}) {
  const t = useTranslations('dealership.balanceSheet.records');
  const day = useBusinessDay();
  const isDesktop = useIsDesktop();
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
      {query.isPending ? null : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <p className="px-3 py-3 text-center text-sm text-[var(--dash-fg-muted)]">{t('empty')}</p>
      ) : (
        <>
          <div
            className={cn('relative overflow-x-auto', query.isPlaceholderData && 'opacity-60')}
            aria-busy={query.isFetching}
          >
            {isDesktop ? (
              <table className="w-full text-[13px]">
                <thead className="bg-tint-sky text-xs text-fg">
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
            ) : (
              <ul>
                {query.data.items.map((item) => (
                  <li key={item.id} className="border-b border-[var(--dash-border)] px-3 py-2">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 text-sm font-medium break-words">
                        {item.party ?? t(`types.${item.type}`)}
                      </span>
                      <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                        <Money value={item.amount} />
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs break-words text-[var(--dash-fg-muted)]">
                      {[day(item.date), item.party ? t(`types.${item.type}`) : null, item.reference]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
      {query.data ? (
        <div className={cn('mt-auto px-3 pt-2', tone.head)}>
          <p className="flex justify-between gap-1.5 text-sm font-bold">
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
function NonCashTotals({ data }: { data: BalanceTotals }) {
  const t = useTranslations('dealership.balanceSheet.records');
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--dash-border)] px-3 py-2 text-sm">
      <ChartColumn aria-hidden className="size-4 text-[var(--dash-blue-accent)]" />
      <span className="font-semibold">{t('nonCash')}</span>
      <span>
        {t('types.sale')}: <Money value={data.salesAmount} />
      </span>
      <span>
        {t('types.purchase')}: <Money value={data.purchasesAmount} />
      </span>
    </p>
  );
}

/** A page of rows, its heading, total and page links: the height of a full list. */
function ListSkeleton() {
  return (
    <div className="space-y-1.5 rounded-card border border-[var(--dash-border)] p-3">
      <Skeleton className="h-6 w-32" />
      {Array.from({ length: PAGE_SIZE }, (_, row) => (
        <Skeleton key={row} className="h-[1.6875rem]" />
      ))}
      <Skeleton className="h-22" />
    </div>
  );
}

/**
 * The lists of the chosen kind, asked for side by side and put on the page together. How many
 * rows a period has is not known before, so until then a placeholder stands in for all of them;
 * a list landing alone would push whatever is under it.
 */
function TransactionLists({
  slug,
  businessId,
  kind,
  period,
}: {
  slug: string;
  businessId: string;
  kind: TransactionKind;
  period: Period;
}) {
  const params = useSearchParams();
  const single = kind === 'sales' || kind === 'purchases';
  const filters = (list: TransactionList, param: PageParam) => ({
    list,
    group: single ? ('all' as const) : kind,
    from: period.from,
    to: period.to,
    page: parsePageParam(params.get(param)),
  });
  const list = single ? kind : 'in';
  const first = useBalanceTransactions(slug, businessId, filters(list, 'inPage'));
  const second = useBalanceTransactions(slug, businessId, filters('out', 'outPage'), !single);
  const totals = useBalanceTotals(slug, businessId, period.from, period.to);
  const grid = cn('grid gap-1.5 px-3 pb-1.5', !single && 'xl:grid-cols-2');

  if (first.isPending || (!single && second.isPending)) {
    return (
      <div key="waiting" aria-busy className={grid}>
        <ListSkeleton />
        {single ? null : <ListSkeleton />}
      </div>
    );
  }
  return (
    <>
      <div key="lists" className={grid}>
        <TransactionPanel list={list} query={first} param="inPage" />
        {single ? null : <TransactionPanel list="out" query={second} param="outPage" />}
      </div>
      {totals.data ? <NonCashTotals data={totals.data} /> : null}
    </>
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

  return (
    <section className={cn(panelClass, 'overflow-hidden')}>
      <h2 className="flex items-center gap-2 px-3 pt-1.5 text-base font-semibold">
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
      {/* Sales and purchases have a list of their own; every other kind narrows the same two. */}
      <TransactionLists
        key={kind === 'sales' || kind === 'purchases' ? kind : 'money'}
        slug={slug}
        businessId={businessId}
        kind={kind}
        period={period}
      />
    </section>
  );
}
