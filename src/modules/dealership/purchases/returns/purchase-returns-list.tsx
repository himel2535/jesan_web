'use client';

import { RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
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
import { useSupplierOptions } from '../../master-data/api';
import { Money, useNameOf } from '../../master-data/shared/display';
import { DetailsLink } from '../../master-data/shared/row-actions';
import { ListEmpty, ListSkeleton, LoadError } from '../../master-data/shared/states';
import { PurchaseStatusBadge } from '../purchases-list';
import { usePurchaseReturns } from '../api';
import type { PurchaseReturnFilters, PurchaseStatus } from '../types';

function usePurchaseReturnFilters(): PurchaseReturnFilters {
  const p = useSearchParams();
  const status = p.get('status');
  return {
    purchaseId: p.get('purchaseId') || undefined,
    supplierId: p.get('supplierId') || undefined,
    status: status === 'active' || status === 'void' ? (status as PurchaseStatus) : undefined,
    from: p.get('from') || undefined,
    to: p.get('to') || undefined,
    page: parsePageParam(p.get('page')),
  };
}

function useSetFilters() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  return (update: Record<string, string | undefined>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(update)) {
      if (value === undefined) params.delete(key);
      else params.set(key, value);
    }
    params.delete('page');
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };
}

export function PurchaseReturnsList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.purchases.purchaseReturns');
  const tp = useTranslations('dealership.purchases');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const format = useFormat();
  const nameOf = useNameOf();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const setFilters = useSetFilters();
  const filters = usePurchaseReturnFilters();
  const suppliers = useSupplierOptions(slug, businessId, 'all');
  const query = usePurchaseReturns(slug, businessId, filters);
  const base = `/b/${encodeURIComponent(slug)}`;

  const items = query.data?.items ?? [];
  const showAmount = items.some((r) => 'totalAmount' in r);
  const filtered = Boolean(
    filters.status || filters.supplierId || filters.purchaseId || filters.from || filters.to,
  );

  const clearFilters = () =>
    setFilters({
      status: undefined,
      supplierId: undefined,
      purchaseId: undefined,
      from: undefined,
      to: undefined,
    });

  const day = (d: string) => format.date(`${d}T00:00:00+06:00`);

  return (
    <div className="space-y-2">
      <FilterBar onClearAll={clearFilters}>
        <FilterDate
          id={`${id}-from`}
          label={tp('filters.from')}
          value={filters.from}
          max={filters.to}
          onChange={(from) => setFilters({ from })}
        />
        <FilterDate
          id={`${id}-to`}
          label={tp('filters.to')}
          value={filters.to}
          min={filters.from}
          onChange={(to) => setFilters({ to })}
        />
        <FilterSelect
          id={`${id}-supplier`}
          label={tp('supplier')}
          value={filters.supplierId ?? ''}
          onChange={(supplierId) => setFilters({ supplierId: supplierId || undefined })}
          className="md:w-56"
        >
          <option value="">{tp('filters.supplierAll')}</option>
          {(suppliers.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {nameOf(s)}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          id={`${id}-status`}
          label={tp('status.label')}
          value={filters.status ?? ''}
          onChange={(status) => setFilters({ status: status || undefined })}
        >
          <option value="">{tp('status.all')}</option>
          <option value="active">{tp('status.active')}</option>
          <option value="void">{tp('status.void')}</option>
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
                        {tp('code')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('returnDate')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('purchase')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('supplier')}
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
                        {tp('status.label')}
                      </th>
                      <th scope="col" className={table.th}>
                        <span className="sr-only">{tc('details')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((r) => {
                      const href = `${base}/purchase-returns/${r.id}`;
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
                              href={`${base}/purchases/${r.purchase.id}`}
                              prefetch={false}
                              className="hover:underline"
                            >
                              {r.purchase.code}
                            </Link>
                          </td>
                          <td className={table.td}>{nameOf(r.supplier)}</td>
                          <td className={cn(table.td, 'tabular-nums')}>
                            {format.quantity(r.totalQuantity)}
                          </td>
                          {showAmount ? (
                            <td className={table.td}>
                              {r.totalAmount !== undefined ? <Money value={r.totalAmount} /> : null}
                            </td>
                          ) : null}
                          <td className={table.td}>
                            <PurchaseStatusBadge status={r.status} />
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
                    href={`${base}/purchase-returns/${r.id}`}
                    title={nameOf(r.supplier)}
                    meta={[r.code, day(r.returnDate), r.purchase.code].join(' · ')}
                    badge={<PurchaseStatusBadge status={r.status} />}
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
                        href={`${base}/purchase-returns/${r.id}`}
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
