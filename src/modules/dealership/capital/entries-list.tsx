'use client';

import { ArrowDownToLine, ArrowUpFromLine, Landmark, Plus } from 'lucide-react';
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
import { Money } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { ListEmpty, LoadError } from '../master-data/shared/states';
import { ListPrintLink } from '../statements/print-link';
import { useCapitalEntries, useFundPosition } from './api';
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
import { CAPITAL_KINDS, type CapitalFilters } from './types';

function useCapitalFilters(): CapitalFilters {
  const p = useSearchParams();
  const kind = p.get('kind');
  const status = p.get('status');
  return {
    kind: CAPITAL_KINDS.find((k) => k === kind),
    status: status === 'active' || status === 'void' ? status : undefined,
    from: dateParam(p, 'from'),
    to: dateParam(p, 'to'),
    page: parsePageParam(p.get('page')),
  };
}

/** All-time totals, from the fund position (the browser adds nothing up). */
function EntryTotals({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital.entries.totals');
  const position = useFundPosition(slug, businessId);
  if (!position.data) return null;
  const { capital } = position.data;
  return (
    <KpiGrid className="lg:grid-cols-3">
      <KpiStat
        hue="green"
        icon={ArrowDownToLine}
        label={t('invested')}
        value={<Money value={capital.invested} />}
        note={t('allTime')}
      />
      <KpiStat
        hue="orange"
        icon={ArrowUpFromLine}
        label={t('withdrawn')}
        value={<Money value={capital.withdrawn} />}
        note={t('allTime')}
      />
      <KpiStat
        hue="blue"
        icon={Landmark}
        label={t('net')}
        value={<Money value={capital.net} />}
        note={t('netNote')}
      />
    </KpiGrid>
  );
}

/** The owner's money put into or taken out of this business, 10 per page, newest first. */
export function CapitalEntriesList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const day = useBusinessDay();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const canManage = useCan('capital.manage');
  const filters = useCapitalFilters();
  const query = useCapitalEntries(slug, businessId, filters);
  const base = `/b/${encodeURIComponent(slug)}/capital/entries`;

  const items = query.data?.items ?? [];
  const filtered = Boolean(filters.kind || filters.status || filters.from || filters.to);

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  return (
    <div className="space-y-2">
      <CapitalTabs slug={slug} />
      <EntryTotals slug={slug} businessId={businessId} />
      <FilterBar
        action={
          <>
            <ListPrintLink />
            {canManage ? (
              <Link href={`${base}/new`} prefetch={false} className={buttonLink}>
                <Plus aria-hidden className="size-4" />
                {t('entries.new')}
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
          {label(`${id}-kind`, t('entries.kind'))}
          <select
            id={`${id}-kind`}
            value={filters.kind ?? ''}
            onChange={(e) => setFilters({ kind: e.target.value || undefined })}
            className={filterControl}
          >
            <option value="">{t('entries.kindAll')}</option>
            {CAPITAL_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`entries.kinds.${k}`)}
              </option>
            ))}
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
          icon={Landmark}
          title={t('entries.emptyTitle')}
          description={t('entries.emptyDescription')}
          onClear={() =>
            setFilters({ kind: undefined, status: undefined, from: undefined, to: undefined })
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
                        {t('entries.investor')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('entries.kind')}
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
                    {items.map((entry) => {
                      const href = `${base}/${entry.id}`;
                      const prefetch = () => router.prefetch(href);
                      return (
                        <tr
                          key={entry.id}
                          className={table.row}
                          onMouseEnter={prefetch}
                          onFocus={prefetch}
                        >
                          <th
                            scope="row"
                            className="px-4 py-3 font-mono font-medium whitespace-nowrap"
                          >
                            <Link href={href} prefetch={false} className="hover:underline">
                              {entry.code}
                            </Link>
                          </th>
                          <td className="px-4 py-3 whitespace-nowrap">{day(entry.entryDate)}</td>
                          <td className="px-4 py-3">{entry.investor.name}</td>
                          <td className="px-4 py-3">{t(`entries.kinds.${entry.kind}`)}</td>
                          <td className="px-4 py-3">{methodLabel(entry.method, entry.account)}</td>
                          <td className="px-4 py-3 text-right">
                            <Money
                              value={entry.amount}
                              className={flowClass[entry.kind === 'investment' ? 'in' : 'out']}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <StatusText status={entry.status} />
                          </td>
                          <td className="px-4 py-2 text-right">
                            <DetailsLink href={href} name={entry.code} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((entry) => (
                  <li key={entry.id} className="rounded-card border border-border bg-surface p-2">
                    <Link
                      href={`${base}/${entry.id}`}
                      prefetch={false}
                      className="block hover:underline"
                    >
                      <span className="flex items-start justify-between gap-1.5">
                        <span className="font-mono font-medium">{entry.code}</span>
                        <StatusText status={entry.status} />
                      </span>
                      <span className="mt-1 block text-xs text-fg-muted">
                        {day(entry.entryDate)} · {entry.investor.name} ·{' '}
                        {t(`entries.kinds.${entry.kind}`)} ·{' '}
                        {methodLabel(entry.method, entry.account)}
                      </span>
                    </Link>
                    <p className="mt-2 text-sm">
                      <span className="text-fg-muted">{t('common.amount')}: </span>
                      <Money value={entry.amount} />
                    </p>
                    <div className="mt-1.5 flex justify-end">
                      <DetailsLink href={`${base}/${entry.id}`} name={entry.code} />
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
