'use client';

import { ArrowDownLeft, ArrowUpRight, BookOpen, Eye, Scale, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { FilterBar, FilterDate } from '@/core/ui/filter-bar';
import { useId } from 'react';
import { businessToday } from '@/core/i18n/format';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { Pill } from '@/core/ui/pill';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { LoadError } from '../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { useCashBook } from '../expenses/api';
import {
  LIFETIME_FROM,
  dateParam,
  useBusinessDay,
  useMethodLabel,
  useSetFilters,
} from '../expenses/shared';
import { CashBookListSkeleton } from './skeletons';
import { currentFiscalYearRange } from '../fiscal-period';
import { accountText } from '../bank-accounts/label';
import { ListPrintLink } from '../statements/print-link';

/**
 * The daily cash book (`cashbook.view`): opening/closing balance, totals by method, and one row
 * per day something happened. Every number is the API's; nothing here is added or subtracted in
 * the browser (docs/API.md §13 — the cash book has no table of its own, it is counted live from
 * the business ledger, so commission receipts and entries made by hand are in it too).
 */
export function CashBookView({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.cashBook');
  const tc = useTranslations('dealership.expenses');
  const id = useId();
  const day = useBusinessDay();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  // The page opens on the fiscal year instead of the server's current-month default: the months
  // the owner typed in Opening Balance sit earlier in the year and were invisible on first view.
  // `?from=` / `?to=` (e.g. a dashboard card's link) still win.
  const fiscalYear = currentFiscalYearRange();
  const filters = {
    from: dateParam(params, 'from') ?? fiscalYear.from,
    to: dateParam(params, 'to') ?? fiscalYear.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useCashBook(slug, businessId, filters);

  // `unassigned` is not one of the business's payment methods: it is the money whose method is
  // not recorded (a commission receipt carries none), so it gets its own wording.
  const methodName = (method: string) =>
    method === 'unassigned' ? t('unassigned') : methodLabel(method);

  // In, out and net of one line of a breakdown: the three figures of a phone card.
  const flowFacts = (row: { in: string; out: string; net: string }) => [
    { label: t('in'), value: <Money value={row.in} /> },
    { label: t('out'), value: <Money value={row.out} /> },
    { label: t('net'), value: <Money value={row.net} />, emphasis: true },
  ];

  if (query.isPending) return <CashBookListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;
  // The typed opening-balance months in the range: counted in the totals but on no day, so one
  // row of their own (first page only) lets the days add up to the totals.
  const openingFlows = filters.page === 1 ? (data.openingFlows ?? null) : null;
  // Capital and money between businesses, only when something moved (a non-zero digit is
  // enough to know; nothing is added up here).
  const financing = (
    ['capitalIn', 'capitalOut', 'loanIn', 'loanOut', 'transferIn', 'transferOut'] as const
  )
    .map((key) => ({ key, value: data.totals[key] }))
    .filter((item) => /[1-9]/.test(item.value ?? ''));

  return (
    <div className="space-y-2">
      <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile
          hue="blue"
          icon={<Wallet aria-hidden className="size-3.5" />}
          label={t('openingBalance')}
          value={<Money value={data.openingBalance} />}
        />
        <SummaryTile
          hue="green"
          icon={<ArrowDownLeft aria-hidden className="size-3.5" />}
          label={t('totalIn')}
          value={<Money value={data.totals.in} />}
          note={t('totalInNote')}
        />
        <SummaryTile
          hue="orange"
          icon={<ArrowUpRight aria-hidden className="size-3.5" />}
          label={t('totalOut')}
          value={<Money value={data.totals.out} />}
          note={t('totalOutNote')}
        />
        <SummaryTile
          hue="purple"
          icon={<Scale aria-hidden className="size-3.5" />}
          label={t('closingBalance')}
          value={<Money value={data.closingBalance} />}
          note={t('closingBalanceNote')}
          highlighted
        />
      </SummaryTileGrid>

      {financing.length > 0 ? (
        <div
          className="rounded-card border border-border bg-surface px-2 py-1.5 text-sm"
          data-testid="cash-book-financing"
        >
          <p className="mb-1 font-medium">{t('financing')}</p>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-fg-muted">
            {financing.map((item) => (
              <div key={item.key} className="flex gap-2">
                <dt>{t(item.key)}</dt>
                <dd className="text-fg tabular-nums">
                  <Money value={item.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      <FilterBar
        search={
          <div className="flex gap-2">
            <FilterDate
              id={`${id}-from`}
              label={t('filters.from')}
              value={filters.from}
              max={filters.to}
              className="flex-1 md:flex-none"
              chip={false}
              onChange={(from) => setFilters({ from })}
            />
            <FilterDate
              id={`${id}-to`}
              label={t('filters.to')}
              value={filters.to}
              min={filters.from}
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
              {t('filters.fiscalYear')}
            </button>
            <button
              type="button"
              onClick={() => setFilters({ from: LIFETIME_FROM, to: businessToday() })}
              className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-muted"
            >
              {t('filters.lifetime')}
            </button>
            <div className="ml-auto">
              <ListPrintLink />
            </div>
          </>
        }
      />

      {data.byMethod.length > 0 && !isDesktop ? (
        <CardList>
          {data.byMethod.map((row) => (
            <MobileCard
              key={row.method}
              title={methodName(row.method)}
              badge={row.isCash ? <Pill tone="info">{t('cash')}</Pill> : undefined}
              facts={flowFacts(row)}
            />
          ))}
        </CardList>
      ) : null}

      {data.byMethod.length > 0 && isDesktop ? (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.head}>
              <tr>
                <th scope="col" className={table.th}>
                  {tc('method')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('in')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('out')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('net')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.byMethod.map((row) => (
                <tr key={row.method} className={table.row}>
                  <th scope="row" className={cn(table.td, 'font-medium')}>
                    {methodName(row.method)}
                    {row.isCash ? (
                      <span className="ml-2 text-xs font-normal text-fg-muted">({t('cash')})</span>
                    ) : null}
                  </th>
                  <td className={cn(table.td, 'text-right tabular-nums')}>
                    <Money value={row.in} />
                  </td>
                  <td className={cn(table.td, 'text-right tabular-nums')}>
                    <Money value={row.out} />
                  </td>
                  <td className={cn(table.td, 'text-right tabular-nums')}>
                    <Money value={row.net} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {data.byAccount?.length && !isDesktop ? (
        <CardList>
          {data.byAccount.map((row) => (
            <MobileCard
              key={row.account.id}
              title={`${methodName(row.account.channel)} · ${accountText(row.account)}`}
              facts={flowFacts(row)}
            />
          ))}
        </CardList>
      ) : null}

      {data.byAccount?.length && isDesktop ? (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.head}>
              <tr>
                <th scope="col" className={table.th}>
                  {t('account')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('in')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('out')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('net')}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.byAccount.map((row) => (
                <tr key={row.account.id} className={table.row}>
                  <th scope="row" className={cn(table.td, 'font-medium')}>
                    {methodName(row.account.channel)} · {accountText(row.account)}
                  </th>
                  <td className={cn(table.td, 'text-right tabular-nums')}>
                    <Money value={row.in} />
                  </td>
                  <td className={cn(table.td, 'text-right tabular-nums')}>
                    <Money value={row.out} />
                  </td>
                  <td className={cn(table.td, 'text-right tabular-nums')}>
                    <Money value={row.net} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {data.days.length === 0 && !openingFlows ? (
        <EmptyState icon={BookOpen} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : (
        <>
          <div
            className={cn(isDesktop && table.wrap, query.isPlaceholderData && 'opacity-60')}
            aria-busy={query.isFetching}
          >
            {isDesktop ? (
              <table className={table.table}>
                <thead className={table.head}>
                  <tr>
                    <th scope="col" className={table.th}>
                      {t('date')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('opening')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('collections')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('commission')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('otherIn')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('expenses')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('purchases')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('otherOut')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('closing')}
                    </th>
                    <th scope="col" className={table.th}>
                      <span className="sr-only">{t('dayDetail.details')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {openingFlows ? (
                    <tr
                      className="border-b border-border font-medium text-fg-muted italic"
                      data-testid="cash-book-opening-row"
                    >
                      <th scope="row" className={cn(table.td, 'whitespace-nowrap')}>
                        {t('openingMonths')}
                      </th>
                      <td colSpan={8} className={cn(table.td, 'text-right tabular-nums')}>
                        <span className="inline-flex flex-wrap justify-end gap-x-4 gap-y-1">
                          <span>
                            {t('in')} <Money value={openingFlows.in} />
                          </span>
                          <span>
                            {t('out')} <Money value={openingFlows.out} />
                          </span>
                          <span>
                            {t('net')} <Money value={openingFlows.net} />
                          </span>
                        </span>
                      </td>
                    </tr>
                  ) : null}
                  {data.days.map((row) => (
                    <tr key={row.date} className={table.row}>
                      <th scope="row" className={cn(table.td, 'font-medium whitespace-nowrap')}>
                        {day(row.date)}
                      </th>
                      <td className={cn(table.td, 'text-right tabular-nums')}>
                        <Money value={row.opening} />
                      </td>
                      <td className={cn(table.td, 'text-right tabular-nums')}>
                        <Money value={row.collections} />
                      </td>
                      <td className={cn(table.td, 'text-right tabular-nums')}>
                        <Money value={row.commission} />
                      </td>
                      <td className={cn(table.td, 'text-right tabular-nums')}>
                        <Money value={row.otherIn} />
                      </td>
                      <td className={cn(table.td, 'text-right tabular-nums')}>
                        <Money value={row.expenses} />
                      </td>
                      <td className={cn(table.td, 'text-right tabular-nums')}>
                        <Money value={row.purchases} />
                      </td>
                      <td className={cn(table.td, 'text-right tabular-nums')}>
                        <Money value={row.otherOut} />
                      </td>
                      <td className={cn(table.td, 'text-right font-medium tabular-nums')}>
                        <Money value={row.closing} />
                      </td>
                      <td className={table.td}>
                        <Link
                          href={`/b/${encodeURIComponent(slug)}/cashbook/${row.date}`}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-border px-2 text-xs font-medium text-fg-muted hover:bg-surface-muted hover:text-fg"
                        >
                          <Eye aria-hidden className="size-3.5" />
                          {t('dayDetail.details')}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <CardList>
                {openingFlows ? (
                  <MobileCard
                    key="opening-months"
                    className="italic"
                    title={t('openingMonths')}
                    facts={flowFacts(openingFlows)}
                  />
                ) : null}
                {data.days.map((row) => {
                  const href = `/b/${encodeURIComponent(slug)}/cashbook/${row.date}`;
                  return (
                    <MobileCard
                      key={row.date}
                      href={href}
                      title={day(row.date)}
                      facts={[
                        { label: t('opening'), value: <Money value={row.opening} /> },
                        {
                          label: t('closing'),
                          value: <Money value={row.closing} />,
                          emphasis: true,
                        },
                        { label: t('collections'), value: <Money value={row.collections} /> },
                        { label: t('commission'), value: <Money value={row.commission} /> },
                        { label: t('otherIn'), value: <Money value={row.otherIn} />, wide: true },
                        { label: t('expenses'), value: <Money value={row.expenses} /> },
                        { label: t('purchases'), value: <Money value={row.purchases} /> },
                        { label: t('otherOut'), value: <Money value={row.otherOut} />, wide: true },
                      ]}
                      actions={<DetailsLink href={href} name={day(row.date)} variant="link" />}
                    />
                  );
                })}
              </CardList>
            )}
          </div>
          <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
        </>
      )}
    </div>
  );
}
