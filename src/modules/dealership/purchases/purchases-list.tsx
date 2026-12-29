'use client';

import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Suspense, useId, useState } from 'react';
import { useEarly } from '@/core/api/early';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE } from '@/core/ui/pagination-logic';
import { FilterBar, FilterDate, FilterPicker, FilterSelect } from '@/core/ui/filter-bar';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pill } from '@/core/ui/pill';
import { useKnownIsDesktop } from '@/core/ui/use-media-query';
import { useSupplierOptions } from '../master-data/api';
import { Money, useNameOf } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { ListEmpty, ListSkeleton, LoadError } from '../master-data/shared/states';
import { ListPrintLink } from '../statements/print-link';
import { usePurchases } from './api';
import type { EarlyPurchases } from './early-server';
import { parsePurchaseFilters } from './filters';
import { ProductPicker } from './product-picker';
import { PurchasesSummaryCards, PurchasesSummaryFrame } from './summary-cards';
import type { PurchaseFilters, PurchaseStatus, PurchaseSummary } from './types';

export function PurchaseStatusBadge({ status }: { status: PurchaseStatus }) {
  const t = useTranslations('dealership.purchases.status');
  return (
    <span className={cn('text-sm font-medium', status === 'void' ? 'text-danger' : 'text-success')}>
      {t(status)}
    </span>
  );
}

/** Active / void as a list card's pill. */
function PurchaseStatusPill({ status }: { status: PurchaseStatus }) {
  const t = useTranslations('dealership.purchases.status');
  return <Pill tone={status === 'void' ? 'danger' : 'success'}>{t(status)}</Pill>;
}

/**
 * Purchases, 10 per page, newest first. The total column exists only when the API sends
 * `totalAmount` (product.cost.view); otherwise no space is kept for it.
 */
export function PurchasesList({
  slug,
  businessId,
  early: sent,
}: {
  slug: string;
  businessId: string;
  /** What the server already asked for; without it the browser asks for everything. */
  early?: EarlyPurchases;
}) {
  const early = useEarly(sent);
  const t = useTranslations('dealership.purchases');
  const id = useId();
  const nameOf = useNameOf();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // Entering a purchase needs the price permission too (prices are typed in).
  const mayCreate = useCan('purchase.create');
  const maySeeCost = useCan('product.cost.view');
  const canCreate = mayCreate && maySeeCost;
  const filters = parsePurchaseFilters(params);
  const suppliers = useSupplierOptions(slug, businessId, 'all');
  // Name of a product picked in this session (the URL keeps only the id).
  const [pickedName, setPickedName] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const base = `/b/${encodeURIComponent(slug)}/purchases`;

  const setParams = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete('page');
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const clearFilters = () =>
    setParams({
      from: undefined,
      to: undefined,
      supplierId: undefined,
      productId: undefined,
      status: undefined,
    });

  return (
    <div data-steady-scrollbar className="space-y-2">
      <Suspense fallback={<PurchasesSummaryFrame />}>
        <PurchasesSummaryCards slug={slug} businessId={businessId} early={early?.summary} />
      </Suspense>

      <FilterBar
        action={<ListPrintLink />}
        create={canCreate ? { label: t('new'), href: `${base}/new` } : null}
        onClearAll={() => (setPickedName(null), clearFilters())}
      >
        <FilterDate
          id={`${id}-from`}
          label={t('filters.from')}
          value={filters.from}
          max={filters.to}
          onChange={(from) => setParams({ from })}
        />
        <FilterDate
          id={`${id}-to`}
          label={t('filters.to')}
          value={filters.to}
          min={filters.from}
          onChange={(to) => setParams({ to })}
        />
        {/* A set width: the names arrive later, and a long one must not move the page. */}
        <FilterSelect
          id={`${id}-supplier`}
          label={t('supplier')}
          value={filters.supplierId ?? ''}
          onChange={(supplierId) => setParams({ supplierId: supplierId || undefined })}
          className="md:w-56"
        >
          <option value="">{t('filters.supplierAll')}</option>
          {(suppliers.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {nameOf(s)}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          id={`${id}-status`}
          label={t('status.label')}
          value={filters.status ?? ''}
          onChange={(status) => setParams({ status: status || undefined })}
        >
          <option value="">{t('status.all')}</option>
          <option value="active">{t('status.active')}</option>
          <option value="void">{t('status.void')}</option>
        </FilterSelect>
        <FilterPicker
          id={`${id}-product`}
          label={t('filters.product')}
          emptyText={t('filters.productAll')}
          chosen={filters.productId ? (pickedName ?? t('filters.productChipUnknown')) : undefined}
          open={picking}
          onToggle={() => setPicking((v) => !v)}
          onClear={() => (setPickedName(null), setParams({ productId: undefined }))}
          clearLabel={t('filters.clearProduct')}
        />
        {picking && !filters.productId ? (
          <div className="w-full max-w-xl md:basis-full">
            <ProductPicker
              slug={slug}
              businessId={businessId}
              label={t('filters.product')}
              onPick={(p) => {
                setPickedName(nameOf(p));
                setPicking(false);
                setParams({ productId: p.id });
              }}
            />
          </div>
        ) : null}
      </FilterBar>

      <Suspense fallback={<ListSkeleton toolbar={false} />}>
        <PurchaseResults
          slug={slug}
          businessId={businessId}
          filters={filters}
          early={early}
          onClear={clearFilters}
        />
      </Suspense>
    </div>
  );
}

/** The rows for the current filters: their own request, in their own place under the filters. */
function PurchaseResults({
  slug,
  businessId,
  filters,
  early,
  onClear,
}: {
  slug: string;
  businessId: string;
  filters: PurchaseFilters;
  early: EarlyPurchases | undefined;
  onClear: () => void;
}) {
  const t = useTranslations('dealership.purchases');
  const tc = useTranslations('dealership.common');
  const format = useFormat();
  const nameOf = useNameOf();
  const isDesktop = useKnownIsDesktop();
  const query = usePurchases(slug, businessId, filters, early);
  const base = `/b/${encodeURIComponent(slug)}/purchases`;
  const when = (iso: string) => format.date(`${iso}T00:00:00+06:00`);

  if (query.isPending) return <ListSkeleton toolbar={false} />;
  if (query.isError) {
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const { items, total, pageSize } = query.data;
  if (items.length === 0) {
    const filtered = Boolean(
      filters.from || filters.to || filters.supplierId || filters.productId || filters.status,
    );
    return (
      <ListEmpty
        filtered={filtered}
        icon={ShoppingCart}
        title={t('emptyTitle')}
        description={t('emptyDescription')}
        onClear={onClear}
      />
    );
  }
  const showAmount = items.some((p) => 'totalAmount' in p);
  return (
    <>
      <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
        {isDesktop !== false ? (
          <div className={cn(table.wrap, isDesktop === null && 'hidden md:block')}>
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th scope="col" className={table.th}>
                    {t('code')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('date')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('supplier')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('lines')}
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
                    {t('status.label')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('createdBy')}
                  </th>
                  <th scope="col" className={table.th}>
                    <span className="sr-only">{tc('details')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <PurchaseRow
                    key={p.id}
                    purchase={p}
                    href={`${base}/${p.id}`}
                    showAmount={showAmount}
                    date={when(p.purchaseDate)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {isDesktop !== true ? (
          <CardList className={cn(isDesktop === null && 'md:hidden')}>
            {items.map((p) => (
              <MobileCard
                key={p.id}
                href={`${base}/${p.id}`}
                title={nameOf(p.supplier)}
                meta={`${p.code} · ${when(p.purchaseDate)}`}
                badge={<PurchaseStatusPill status={p.status} />}
                facts={[
                  showAmount &&
                    p.totalAmount !== undefined && {
                      label: t('totalAmount'),
                      value: <Money value={p.totalAmount} />,
                      emphasis: true,
                    },
                  { label: t('totalQuantity'), value: format.quantity(p.totalQuantity) },
                  { label: t('lines'), value: format.number(p.itemCount) },
                ]}
                actions={<DetailsLink href={`${base}/${p.id}`} name={p.code} variant="link" />}
              />
            ))}
          </CardList>
        ) : null}
      </div>
      <Pagination totalItems={total} pageSize={pageSize || PAGE_SIZE} />
    </>
  );
}

function PurchaseRow({
  purchase: p,
  href,
  showAmount,
  date,
}: {
  purchase: PurchaseSummary;
  href: string;
  showAmount: boolean;
  date: string;
}) {
  const format = useFormat();
  const nameOf = useNameOf();
  return (
    <tr className={table.row}>
      <th scope="row" className={cn(table.td, 'font-mono font-medium whitespace-nowrap')}>
        <Link href={href} prefetch={false} className="hover:underline">
          {p.code}
        </Link>
      </th>
      <td className={cn(table.td, 'whitespace-nowrap')}>{date}</td>
      <td className={table.td}>{nameOf(p.supplier)}</td>
      <td className={cn(table.td, 'tabular-nums')}>{format.number(p.itemCount)}</td>
      <td className={cn(table.td, 'tabular-nums')}>{format.quantity(p.totalQuantity)}</td>
      {showAmount ? (
        <td className={table.td}>
          {p.totalAmount !== undefined ? <Money value={p.totalAmount} /> : null}
        </td>
      ) : null}
      <td className={table.td}>
        <PurchaseStatusBadge status={p.status} />
      </td>
      <td className={cn(table.td, 'whitespace-nowrap text-fg-muted')}>{p.createdBy.name}</td>
      <td className={cn(table.td, 'py-2 text-right')}>
        <DetailsLink href={href} name={p.code} />
      </td>
    </tr>
  );
}
