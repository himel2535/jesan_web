'use client';

import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, HandCoins, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { ListSkeleton } from '@/core/ui/skeleton';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money, useNameOf } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { ListEmpty, LoadError } from '../master-data/shared/states';
import { ListPrintLink } from '../statements/print-link';
import { useFundPosition, useFundTransfers, useInterBusiness } from './api';
import {
  CapitalTabs,
  StatusText,
  buttonLink,
  dateParam,
  filterControl,
  useBusinessDay,
  useMethodLabel,
  useSetFilters,
} from './shared';
import { FilterBar, KpiGrid, KpiStat, flowClass, table } from './ui';
import { TRANSFER_KINDS, type TransferFilters } from './types';

function useTransferFilters(): TransferFilters {
  const p = useSearchParams();
  const kind = p.get('kind');
  const side = p.get('side');
  const status = p.get('status');
  return {
    kind: TRANSFER_KINDS.find((k) => k === kind),
    side: side === 'out' || side === 'in' ? side : undefined,
    status: status === 'active' || status === 'void' ? status : undefined,
    from: dateParam(p, 'from'),
    to: dateParam(p, 'to'),
    page: parsePageParam(p.get('page')),
  };
}

/** All-time figures: capital moved for good and the loans still open, as the API has them. */
function TransferTotals({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital.transfers.totals');
  const position = useFundPosition(slug, businessId);
  const loans = useInterBusiness(slug, businessId);
  if (!position.data || !loans.data) return null;
  const { capital } = position.data;
  return (
    <KpiGrid>
      <KpiStat
        hue="green"
        icon={ArrowDownToLine}
        label={t('movedIn')}
        value={<Money value={capital.transferredIn} />}
        note={t('movedNote')}
      />
      <KpiStat
        hue="orange"
        icon={ArrowUpFromLine}
        label={t('movedOut')}
        value={<Money value={capital.transferredOut} />}
        note={t('movedNote')}
      />
      <KpiStat
        hue="teal"
        icon={HandCoins}
        label={t('receivable')}
        value={<Money value={loans.data.receivable} />}
        note={t('loanNote')}
      />
      <KpiStat
        hue="purple"
        icon={ArrowLeftRight}
        label={t('payable')}
        value={<Money value={loans.data.payable} />}
        note={t('loanNote')}
      />
    </KpiGrid>
  );
}

/**
 * Money moved between the owner's businesses, as this business sees it: what it sent and what it
 * received, 10 per page, newest first. A business only ever reads its own side of a transfer.
 */
export function TransfersList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const canManage = useCan('capital.manage');
  const filters = useTransferFilters();
  const query = useFundTransfers(slug, businessId, filters);
  const base = `/b/${encodeURIComponent(slug)}/capital/transfers`;

  const items = query.data?.items ?? [];
  const filtered = Boolean(
    filters.kind || filters.side || filters.status || filters.from || filters.to,
  );

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  return (
    <div className="space-y-2">
      <CapitalTabs slug={slug} />
      <TransferTotals slug={slug} businessId={businessId} />
      <FilterBar
        action={
          <>
            <ListPrintLink />
            {canManage ? (
              <Link href={`${base}/new`} prefetch={false} className={buttonLink}>
                <Plus aria-hidden className="size-4" />
                {t('transfers.new')}
              </Link>
            ) : null}
          </>
        }
      >
        <div>
          {label(`${id}-from`, t('filters.from'))}
          <input
            id={`${id}-from`}
            type="date"
            value={filters.from ?? ''}
            max={filters.to}
            onChange={(e) => setFilters({ from: e.target.value || undefined })}
            className={filterControl}
          />
        </div>
        <div>
          {label(`${id}-to`, t('filters.to'))}
          <input
            id={`${id}-to`}
            type="date"
            value={filters.to ?? ''}
            min={filters.from}
            onChange={(e) => setFilters({ to: e.target.value || undefined })}
            className={filterControl}
          />
        </div>
        <div className="xl:max-2xl:w-40">
          {label(`${id}-kind`, t('transfers.kind'))}
          <select
            id={`${id}-kind`}
            value={filters.kind ?? ''}
            onChange={(e) => setFilters({ kind: e.target.value || undefined })}
            className={filterControl}
          >
            <option value="">{t('transfers.kindAll')}</option>
            {TRANSFER_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`transfers.kinds.${k}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          {label(`${id}-side`, t('transfers.direction'))}
          <select
            id={`${id}-side`}
            value={filters.side ?? ''}
            onChange={(e) => setFilters({ side: e.target.value || undefined })}
            className={filterControl}
          >
            <option value="">{t('transfers.sideAll')}</option>
            <option value="out">{t('transfers.sides.out')}</option>
            <option value="in">{t('transfers.sides.in')}</option>
          </select>
        </div>
        <div>
          {label(`${id}-status`, t('status.label'))}
          <select
            id={`${id}-status`}
            value={filters.status ?? ''}
            onChange={(e) => setFilters({ status: e.target.value || undefined })}
            className={filterControl}
          >
            <option value="">{t('status.all')}</option>
            <option value="active">{t('status.active')}</option>
            <option value="void">{t('status.void')}</option>
          </select>
        </div>
      </FilterBar>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={ArrowLeftRight}
          title={t('transfers.emptyTitle')}
          description={t('transfers.emptyDescription')}
          onClear={() =>
            setFilters({
              kind: undefined,
              side: undefined,
              status: undefined,
              from: undefined,
              to: undefined,
            })
          }
        />
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.head}>
                    <tr>
                      <th scope="col" className={table.th}>
                        {tc('code')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('common.date')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('transfers.counterpart')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('transfers.kind')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('common.method')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {t('common.amount')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('status.label')}
                      </th>
                      <th scope="col" className={table.th}>
                        <span className="sr-only">{tc('details')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => {
                      const href = `${base}/${row.id}`;
                      const prefetch = () => router.prefetch(href);
                      return (
                        <tr
                          key={row.id}
                          className={table.row}
                          onMouseEnter={prefetch}
                          onFocus={prefetch}
                        >
                          <th
                            scope="row"
                            className="px-4 py-3 font-mono font-medium whitespace-nowrap"
                          >
                            <Link href={href} prefetch={false} className="hover:underline">
                              {row.code}
                            </Link>
                          </th>
                          <td className="px-4 py-3 whitespace-nowrap">{day(row.entryDate)}</td>
                          <td className="px-4 py-3">
                            {t(`transfers.sideTo.${row.side}`, {
                              business: nameOf(row.counterpart),
                            })}
                          </td>
                          <td className="px-4 py-3">{t(`transfers.kinds.${row.kind}`)}</td>
                          <td className="px-4 py-3">{methodLabel(row.method, row.account)}</td>
                          <td className="px-4 py-3 text-right">
                            <Money value={row.amount} className={flowClass[row.side]} />
                          </td>
                          <td className="px-4 py-3">
                            <StatusText status={row.status} />
                          </td>
                          <td className="px-4 py-2 text-right">
                            <DetailsLink href={href} name={row.code} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((row) => (
                  <li key={row.id} className="rounded-card border border-border bg-surface p-2">
                    <Link
                      href={`${base}/${row.id}`}
                      prefetch={false}
                      className="block hover:underline"
                    >
                      <span className="flex items-start justify-between gap-1.5">
                        <span className="font-mono font-medium">{row.code}</span>
                        <StatusText status={row.status} />
                      </span>
                      <span className="mt-1 block text-xs text-fg-muted">
                        {day(row.entryDate)} · {t(`transfers.kinds.${row.kind}`)} ·{' '}
                        {methodLabel(row.method, row.account)}
                      </span>
                      <span className="mt-1 block text-xs text-fg-muted">
                        {t(`transfers.sideTo.${row.side}`, { business: nameOf(row.counterpart) })}
                      </span>
                    </Link>
                    <p className="mt-2 text-sm">
                      <span className="text-fg-muted">{t('common.amount')}: </span>
                      <Money value={row.amount} />
                    </p>
                    <div className="mt-1.5 flex justify-end">
                      <DetailsLink href={`${base}/${row.id}`} name={row.code} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </div>
  );
}
