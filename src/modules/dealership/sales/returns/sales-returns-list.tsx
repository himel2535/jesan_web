'use client';

import { RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { FilterBar, FilterDate, FilterSelect } from '@/core/ui/filter-bar';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money, useNameOf } from '../../master-data/shared/display';
import { DetailsLink } from '../../master-data/shared/row-actions';
import { ListEmpty, LoadError } from '../../master-data/shared/states';
import { useSalesReturns } from '../api';
import { ListSkeleton } from '../skeletons';
import {
  CustomerFilterPanel,
  CustomerFilterTrigger,
  DocumentBadge,
  StatusText,
  dateParam,
  useBusinessDay,
  useCustomerFilterController,
  useSetFilters,
} from '../shared';
import type { SalesReturnFilters } from '../types';

function useSalesReturnFilters(): SalesReturnFilters {
  const p = useSearchParams();
  const status = p.get('status');
  return {
    deliveryId: p.get('deliveryId') || undefined,
    customerId: p.get('customerId') || undefined,
    status: status === 'active' || status === 'void' ? status : undefined,
    from: dateParam(p, 'from'),
    to: dateParam(p, 'to'),
    page: parsePageParam(p.get('page')),
  };
}

export function SalesReturnsList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.sales.salesReturns');
  const ts = useTranslations('dealership.sales');
  const tf = useTranslations('dealership.sales.filters');
  const tc = useTranslations('dealership.sales.common');
  const td = useTranslations('dealership.common');
  const id = useId();
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const setFilters = useSetFilters();
  const filters = useSalesReturnFilters();
  const customerFilter = useCustomerFilterController();
  const query = useSalesReturns(slug, businessId, filters);
  const base = `/b/${encodeURIComponent(slug)}`;

  const items = query.data?.items ?? [];
  const showAmount = items.some((r) => 'totalAmount' in r);
  const filtered = Boolean(
    filters.status || filters.customerId || filters.deliveryId || filters.from || filters.to,
  );

  const clearFilters = () =>
    setFilters({
      status: undefined,
      customerId: undefined,
      deliveryId: undefined,
      from: undefined,
      to: undefined,
    });

  return (
    <div className="space-y-2">
      <FilterBar onClearAll={() => (customerFilter.setPickedName(null), clearFilters())}>
        <CustomerFilterTrigger customerId={filters.customerId} controller={customerFilter} />
        <CustomerFilterPanel
          slug={slug}
          businessId={businessId}
          customerId={filters.customerId}
          controller={customerFilter}
        />
        <FilterDate
          id={`${id}-from`}
          label={tf('from')}
          value={filters.from}
          max={filters.to}
          onChange={(from) => setFilters({ from })}
        />
        <FilterDate
          id={`${id}-to`}
          label={tf('to')}
          value={filters.to}
          min={filters.from}
          onChange={(to) => setFilters({ to })}
        />
        <FilterSelect
          id={`${id}-status`}
          label={ts('status.label')}
          value={filters.status ?? ''}
          onChange={(status) => setFilters({ status: status || undefined })}
        >
          <option value="">{ts('status.all')}</option>
          <option value="active">{ts('status.active')}</option>
          <option value="void">{ts('status.void')}</option>
        </FilterSelect>
      </FilterBar>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={RotateCcw}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
          onClear={clearFilters}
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
                        {t('returnDate')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('delivery')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('customer')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('totalQuantity')}
                      </th>
                      {showAmount ? (
                        <th scope="col" className={table.th}>
                          {t('totalAmount')}
                        </th>
                      ) : null}
                      <th scope="col" className={table.th}>
                        {ts('status.label')}
                      </th>
                      <th scope="col" className={table.th}>
                        <span className="sr-only">{td('details')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((r) => {
                      const href = `${base}/sales-returns/${r.id}`;
                      const prefetch = () => router.prefetch(href);
                      return (
                        <tr
                          key={r.id}
                          className={table.row}
                          onMouseEnter={prefetch}
                          onFocus={prefetch}
                        >
                          <th
                            scope="row"
                            className={cn(table.td, 'font-mono font-medium whitespace-nowrap')}
                          >
                            <Link href={href} prefetch={false} className="hover:underline">
                              {r.code}
                            </Link>
                          </th>
                          <td className={cn(table.td, 'whitespace-nowrap')}>{day(r.returnDate)}</td>
                          <td className={cn(table.td, 'font-mono')}>
                            <Link
                              href={`${base}/deliveries/${r.delivery.id}`}
                              prefetch={false}
                              className="hover:underline"
                            >
                              {r.delivery.code}
                            </Link>
                          </td>
                          <td className={table.td}>{nameOf(r.customer)}</td>
                          <td className={cn(table.td, 'tabular-nums')}>
                            {format.quantity(r.totalQuantity)}
                          </td>
                          {showAmount ? (
                            <td className={table.td}>
                              {r.totalAmount !== undefined ? <Money value={r.totalAmount} /> : null}
                            </td>
                          ) : null}
                          <td className={table.td}>
                            <StatusText status={r.status} />
                          </td>
                          <td className={cn(table.td, 'py-2 text-right')}>
                            <DetailsLink href={href} name={r.code} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((r) => (
                  <MobileCard
                    key={r.id}
                    href={`${base}/sales-returns/${r.id}`}
                    title={nameOf(r.customer)}
                    meta={[r.code, day(r.returnDate), r.delivery.code].join(' · ')}
                    badge={<DocumentBadge status={r.status} />}
                    facts={[
                      r.totalAmount !== undefined && {
                        label: t('totalAmount'),
                        value: <Money value={r.totalAmount} />,
                        emphasis: true,
                      },
                      { label: t('totalQuantity'), value: format.quantity(r.totalQuantity) },
                    ]}
                    actions={
                      <DetailsLink
                        href={`${base}/sales-returns/${r.id}`}
                        name={r.code}
                        variant="link"
                      />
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
