'use client';

import { Receipt } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { useQueuedRecords } from '@/core/offline/queued-records';
import { useIsOnline } from '@/core/offline/provider';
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
import { useOrders } from '../api';
import { ListSkeleton } from '../skeletons';
import {
  CustomerFilterPanel,
  CustomerFilterTrigger,
  DeliveryBadge,
  DeliveryProgress,
  DocumentBadge,
  StatusText,
  dateParam,
  useBusinessDay,
  useCustomerFilterController,
  useSetFilters,
} from '../shared';
import { QueuedNotice } from '../queued-notice';
import { QueuedOrders } from './queued-orders';
import { SalesSummaryCards } from '../summary-cards';
import { NO_SALE_PLACE, SalePlaceFilterFields, SrName, hasSr, salePlaceFilters } from '../sr';
import { ORDER_STATUS_FILTERS, type OrderFilters, type OrderSummary } from '../types';

/** Filters live in the URL (?status=&customerId=&srId=&territoryId=&areaId=&from=&to=&page=). */
function useOrderFilters(): OrderFilters {
  const p = useSearchParams();
  const status = p.get('status');
  return {
    status: ORDER_STATUS_FILTERS.find((s) => s === status),
    customerId: p.get('customerId') || undefined,
    ...salePlaceFilters(p),
    from: dateParam(p, 'from'),
    to: dateParam(p, 'to'),
    page: parsePageParam(p.get('page')),
  };
}

/**
 * Orders, 10 per page, newest first. The total column exists only when the API sends
 * `totalAmount`; otherwise no space is kept for it. Changing a filter or a page keeps the
 * rows on screen (placeholderData) so nothing flickers.
 */
export function OrdersList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.sales.orders');
  const tc = useTranslations('dealership.sales.common');
  const tf = useTranslations('dealership.sales.filters');
  const ts = useTranslations('dealership.sales');
  const td = useTranslations('dealership.common');
  const tsr = useTranslations('dealership.sr');
  const id = useId();
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const isDesktop = useIsDesktop();
  const setFilters = useSetFilters();
  const canCreate = useCan('sale.create');
  const filters = useOrderFilters();
  const customerFilter = useCustomerFilterController();
  // With no connection the device knows only the open orders: show those, and say so.
  const online = useIsOnline();
  const openOnly = !online && !filters.status;
  const query = useOrders(slug, businessId, openOnly ? { ...filters, status: 'open' } : filters);
  const base = `/b/${encodeURIComponent(slug)}/sales`;

  // Orders saved on this device and not sent yet: on the first page, unfiltered.
  const unfiltered = !(
    filters.status ||
    filters.customerId ||
    filters.from ||
    filters.to ||
    filters.srId ||
    filters.territoryId ||
    filters.areaId
  );
  const queued = useQueuedRecords(
    'order',
    businessId,
    () => true,
    unfiltered && filters.page === 1,
  );

  const items = query.data?.items ?? [];
  const showAmount = items.some((o) => 'totalAmount' in o);
  const showSr = hasSr(items);
  const filtered = Boolean(
    filters.status ||
    filters.customerId ||
    filters.from ||
    filters.to ||
    filters.srId ||
    filters.territoryId ||
    filters.areaId,
  );

  const clearFilters = () =>
    setFilters({
      status: undefined,
      customerId: undefined,
      from: undefined,
      to: undefined,
      ...NO_SALE_PLACE,
    });

  return (
    <div className="space-y-2">
      <QueuedNotice />
      {openOnly ? (
        <p
          className="rounded-card border border-border bg-surface p-2 text-sm text-fg-muted"
          role="status"
        >
          {ts('offlineOpenOnly')}
        </p>
      ) : null}
      {online ? <SalesSummaryCards slug={slug} businessId={businessId} /> : null}
      <FilterBar
        create={canCreate ? { label: t('new'), href: `${base}/new` } : null}
        onClearAll={() => (customerFilter.setPickedName(null), clearFilters())}
      >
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
          label={ts('deliveryStatus.label')}
          value={filters.status ?? ''}
          onChange={(status) => setFilters({ status: status || undefined })}
        >
          <option value="">{ts('deliveryStatus.all')}</option>
          {ORDER_STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {s === 'void' ? ts('status.void') : ts(`deliveryStatus.${s}`)}
            </option>
          ))}
        </FilterSelect>
        <SalePlaceFilterFields
          slug={slug}
          businessId={businessId}
          idPrefix={id}
          value={filters}
          onChange={setFilters}
        />
      </FilterBar>

      <QueuedOrders slug={slug} records={queued} />

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 && queued.length > 0 ? null : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={Receipt}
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
                        {tc('date')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tc('customer')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tc('totalQuantity')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('remainingQuantity')}
                      </th>
                      {showAmount ? (
                        <th scope="col" className={table.th}>
                          {tc('totalAmount')}
                        </th>
                      ) : null}
                      <th scope="col" className={table.th}>
                        {ts('deliveryStatus.label')}
                      </th>
                      {showSr ? (
                        <th scope="col" className={table.th}>
                          {tsr('short')}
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
                    {items.map((o) => (
                      <OrderRow
                        key={o.id}
                        order={o}
                        href={`${base}/${o.id}`}
                        showAmount={showAmount}
                        showSr={showSr}
                        date={day(o.orderDate)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((o) => (
                  <MobileCard
                    key={o.id}
                    href={`${base}/${o.id}`}
                    title={nameOf(o.customer)}
                    meta={[o.code, day(o.orderDate), o.sr ? `${tsr('short')}: ${o.sr.name}` : null]
                      .filter(Boolean)
                      .join(' · ')}
                    badge={
                      o.status === 'void' ? (
                        <DocumentBadge status={o.status} />
                      ) : (
                        <DeliveryBadge status={o.deliveryStatus} />
                      )
                    }
                    facts={[
                      o.totalAmount !== undefined && {
                        label: tc('totalAmount'),
                        value: <Money value={o.totalAmount} />,
                        emphasis: true,
                      },
                      { label: tc('totalQuantity'), value: format.quantity(o.totalQuantity) },
                      {
                        label: t('remainingQuantity'),
                        value: format.quantity(o.remainingQuantity),
                      },
                    ]}
                    actions={<DetailsLink href={`${base}/${o.id}`} name={o.code} variant="link" />}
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

function OrderRow({
  order: o,
  href,
  showAmount,
  showSr,
  date,
}: {
  order: OrderSummary;
  href: string;
  showAmount: boolean;
  showSr: boolean;
  date: string;
}) {
  const format = useFormat();
  const nameOf = useNameOf();
  const router = useRouter();
  // Hover or focus on the row starts the detail page before the click.
  const prefetch = () => router.prefetch(href);
  return (
    <tr className={table.row} onMouseEnter={prefetch} onFocus={prefetch}>
      <th scope="row" className={cn(table.td, 'font-mono font-medium whitespace-nowrap')}>
        <Link href={href} prefetch={false} className="hover:underline">
          {o.code}
        </Link>
      </th>
      <td className={cn(table.td, 'whitespace-nowrap')}>{date}</td>
      <td className={table.td}>{nameOf(o.customer)}</td>
      <td className={cn(table.td, 'tabular-nums')}>{format.quantity(o.totalQuantity)}</td>
      <td className={cn(table.td, 'tabular-nums')}>{format.quantity(o.remainingQuantity)}</td>
      {showAmount ? (
        <td className={table.td}>
          {o.totalAmount !== undefined ? <Money value={o.totalAmount} /> : null}
        </td>
      ) : null}
      <td className={table.td}>
        <DeliveryProgress status={o.deliveryStatus} />
      </td>
      {showSr ? (
        <td className={table.td}>
          <SrName sr={o.sr} />
        </td>
      ) : null}
      <td className={table.td}>
        <StatusText status={o.status} />
      </td>
      <td className={cn(table.td, 'py-2 text-right')}>
        <DetailsLink href={href} name={o.code} />
      </td>
    </tr>
  );
}
