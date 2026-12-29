'use client';

import { ArrowRightLeft, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { ListSkeleton } from '@/core/ui/skeleton';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { FilterDate, FilterSelect } from '@/core/ui/filter-bar';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { ListEmpty, LoadError } from '../master-data/shared/states';
import { ListPrintLink } from '../statements/print-link';
import { useFundPosition, useMethodTransfers } from './api';
import {
  CapitalTabs,
  StatusText,
  dateParam,
  useBusinessDay,
  useMethodLabel,
  useSetFilters,
} from './shared';
import { FilterBar, KpiGrid, KpiStat, table } from './ui';
import type { MethodTransferFilters } from './types';

function useMethodTransferFilters(): MethodTransferFilters {
  const p = useSearchParams();
  const status = p.get('status');
  return {
    status: status === 'active' || status === 'void' ? status : undefined,
    from: dateParam(p, 'from'),
    to: dateParam(p, 'to'),
    page: parsePageParam(p.get('page')),
  };
}

const POCKET_HUES = ['blue', 'green', 'purple', 'orange', 'teal'] as const;

/** What each method can spend now: the figures a move is checked against. */
function Pockets({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital.methodTransfers');
  const methodLabel = useMethodLabel();
  const position = useFundPosition(slug, businessId);
  if (!position.data) return null;
  const pockets = position.data.fund.byMethod.filter((row) => row.method !== 'unassigned');
  return (
    <KpiGrid columns="sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
      {pockets.map((row, i) => (
        <KpiStat
          key={row.method}
          hue={POCKET_HUES[i % POCKET_HUES.length] ?? 'blue'}
          icon={Wallet}
          label={methodLabel(row.method)}
          value={<Money value={row.available} />}
          note={t('pocketNote')}
        />
      ))}
    </KpiGrid>
  );
}

/**
 * Money moved between the business's own methods (bank to cash, cash to bank, ...), 10 per
 * page, newest first. Nothing entered or left the business, so none of it is income or expense.
 */
export function MethodTransfersList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const day = useBusinessDay();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const canManage = useCan('capital.manage');
  const filters = useMethodTransferFilters();
  const query = useMethodTransfers(slug, businessId, filters);
  const base = `/b/${encodeURIComponent(slug)}/capital/method-transfers`;

  const items = query.data?.items ?? [];
  const filtered = Boolean(filters.status || filters.from || filters.to);

  return (
    <div className="space-y-2">
      <CapitalTabs slug={slug} />
      <Pockets slug={slug} businessId={businessId} />
      <FilterBar
        action={<ListPrintLink />}
        create={canManage ? { label: t('methodTransfers.new'), href: `${base}/new` } : null}
        onClearAll={() =>
          setFilters({
            status: undefined,
            from: undefined,
            to: undefined,
          })
        }
      >
        <FilterDate
          id={`${id}-from`}
          label={t('filters.from')}
          value={filters.from}
          max={filters.to}
          onChange={(from) => setFilters({ from })}
        />
        <FilterDate
          id={`${id}-to`}
          label={t('filters.to')}
          value={filters.to}
          min={filters.from}
          onChange={(to) => setFilters({ to })}
        />
        <FilterSelect
          id={`${id}-status`}
          label={t('status.label')}
          value={filters.status ?? ''}
          onChange={(value) => setFilters({ status: value || undefined })}
        >
          <option value="">{t('status.all')}</option>
          <option value="active">{t('status.active')}</option>
          <option value="void">{t('status.void')}</option>
        </FilterSelect>
      </FilterBar>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={ArrowRightLeft}
          title={t('methodTransfers.emptyTitle')}
          description={t('methodTransfers.emptyDescription')}
          onClear={() =>
            setFilters({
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
                        {t('methodTransfers.from')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('methodTransfers.to')}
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
                            {methodLabel(row.fromMethod, row.fromAccount)}
                          </td>
                          <td className="px-4 py-3">{methodLabel(row.toMethod, row.toAccount)}</td>
                          <td className="px-4 py-3 text-right">
                            <Money value={row.amount} />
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
              <CardList>
                {items.map((row) => (
                  <MobileCard
                    key={row.id}
                    href={`${base}/${row.id}`}
                    title={t('methodTransfers.route', {
                      from: methodLabel(row.fromMethod, row.fromAccount),
                      to: methodLabel(row.toMethod, row.toAccount),
                    })}
                    meta={`${row.code} · ${day(row.entryDate)}`}
                    badge={<StatusText status={row.status} />}
                    facts={[
                      {
                        label: t('common.amount'),
                        value: <Money value={row.amount} />,
                        emphasis: true,
                        wide: true,
                      },
                    ]}
                    actions={
                      <DetailsLink href={`${base}/${row.id}`} name={row.code} variant="link" />
                    }
                  />
                ))}
              </CardList>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </div>
  );
}
