'use client';

import { Package } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { localizedName } from '@/core/auth/types';
import { cn } from '@/core/ui/cn';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE } from '@/core/ui/pagination-logic';
import { FilterSelect } from '@/core/ui/filter-bar';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { table } from '@/core/ui/list';
import { useStock } from '../../stock/api';
import { useCategories, useProducts, useSaveProduct, useUnits } from '../api';
import { ActiveBadge, Money, StatusBadge, useNameOf } from '../shared/display';
import { useListParams, useSetListParams } from '../shared/list-params';
import { ListToolbar } from '../shared/list-toolbar';
import { DetailsLink, RowActions } from '../shared/row-actions';
import { ListEmpty, ListSkeleton, LoadError, Notice } from '../shared/states';
import type { Product } from '../types';

/**
 * Products of one business, 10 per page, searchable by English/Bangla name and code.
 * The purchase-price column exists only with `product.cost.view` — without it the API sends no
 * `lastPurchasePrice` and the UI keeps no space for it.
 */
export function ProductsList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership');
  const locale = useLocale();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const canManage = useCan('product.manage');
  const canSeeCost = useCan('product.cost.view');
  const canDeactivate = useCan('product.deactivate');
  const save = useSaveProduct(slug, businessId);
  const [notice, setNotice] = useState<string | null>(null);
  const params = useListParams();
  const setParams = useSetListParams();
  const query = useProducts(slug, businessId, params);
  const categories = useCategories(slug, businessId, 'all');
  const units = useUnits(slug, businessId);
  // Current stock: GET products has no stock, so ask GET stock with the same filters (same
  // order and search on the API) and match by id; only with stock.view (DECISIONS.md).
  const canSeeStock = useCan('stock.view');
  const stock = useStock(
    slug,
    businessId,
    {
      search: params.search,
      categoryId: params.categoryId,
      active: params.active,
      page: params.page,
    },
    canSeeStock,
  );
  const stockOf = (id: string) => stock.data?.items.find((r) => r.id === id)?.currentStock;
  const base = `/b/${encodeURIComponent(slug)}/products`;

  const unitName = (key: string) => {
    const unit = units.data?.items.find((u) => u.key === key);
    return unit ? localizedName(unit, locale) : key;
  };
  const items = query.data?.items ?? [];
  const filtered = Boolean(params.search || params.categoryId || params.active !== 'true');
  // Belt and braces: the column needs the permission AND the field in the data.
  const showCost = canSeeCost && items.some((p) => 'lastPurchasePrice' in p);
  const actions = (p: Product, variant?: 'link') => (
    <>
      <DetailsLink href={`${base}/${p.id}`} name={nameOf(p)} variant={variant} />
      <RowActions
        name={nameOf(p)}
        isActive={p.isActive}
        editHref={canManage ? `${base}/${p.id}/edit` : undefined}
        canDeactivate={canDeactivate}
        onToggleActive={async (reason) => {
          await save.mutateAsync({ id: p.id, body: { isActive: !p.isActive, reason } });
          setNotice(t('common.statusChanged'));
        }}
      />
    </>
  );

  return (
    <div className="space-y-2">
      <ListToolbar
        searchPlaceholder={t('products.searchPlaceholder')}
        create={canManage ? { label: t('products.new'), href: `${base}/new` } : null}
        clearKeys={['category']}
      >
        <FilterSelect
          label={t('products.categoryFilter')}
          value={params.categoryId ?? ''}
          onChange={(value) => setParams({ category: value || undefined })}
        >
          <option value="">{t('products.allCategories')}</option>
          {(categories.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {nameOf(c)}
            </option>
          ))}
        </FilterSelect>
      </ListToolbar>

      <Notice>{notice}</Notice>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={Package}
          title={t('products.emptyTitle')}
          description={t('products.emptyDescription')}
          onClear={() => setParams({ search: undefined, category: undefined, active: undefined })}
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
                        {t('common.code')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('common.name')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('products.category')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('products.unit')}
                      </th>
                      {canSeeStock ? (
                        <th scope="col" className={table.th}>
                          {t('products.currentStock')}
                        </th>
                      ) : null}
                      {showCost ? (
                        <th scope="col" className={table.th}>
                          {t('products.lastPurchasePrice')}
                        </th>
                      ) : null}
                      <th scope="col" className={table.th}>
                        {t('common.status')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {t('common.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((p) => (
                      <tr key={p.id} className={table.row}>
                        <td className={cn(table.td, 'font-mono text-xs whitespace-nowrap')}>
                          {p.code}
                        </td>
                        <th scope="row" className={cn(table.td, 'font-medium')}>
                          <Link
                            href={`${base}/${p.id}`}
                            prefetch={false}
                            className="hover:underline"
                          >
                            {nameOf(p)}
                          </Link>
                          <span className="block text-xs font-normal text-fg-muted">
                            {locale === 'bn' ? p.nameEn : p.nameBn}
                          </span>
                        </th>
                        <td className={table.td}>{nameOf(p.category)}</td>
                        <td className={table.td}>{unitName(p.unitKey)}</td>
                        {canSeeStock ? (
                          <td className={cn(table.td, 'tabular-nums')}>
                            <StockCell value={stockOf(p.id)} />
                          </td>
                        ) : null}
                        {showCost ? (
                          <td className={table.td}>
                            <LastPrice value={p.lastPurchasePrice} />
                          </td>
                        ) : null}
                        <td className={table.td}>
                          <StatusBadge active={p.isActive} />
                        </td>
                        <td className={cn(table.td, 'py-2')}>
                          <div className="flex items-center justify-end gap-1">{actions(p)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    href={`${base}/${p.id}`}
                    showCost={showCost}
                    unitName={unitName}
                    stock={canSeeStock ? stockOf(p.id) : undefined}
                    showStock={canSeeStock}
                    actions={actions(p, 'link')}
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

function ProductCard({
  product,
  href,
  showCost,
  unitName,
  stock,
  showStock,
  actions,
}: {
  product: Product;
  href: string;
  showCost: boolean;
  unitName: (key: string) => string;
  stock: string | undefined;
  showStock: boolean;
  actions: ReactNode;
}) {
  const t = useTranslations('dealership');
  const nameOf = useNameOf();
  return (
    <MobileCard
      href={href}
      title={nameOf(product)}
      meta={`${product.code} · ${nameOf(product.category)}`}
      badge={<ActiveBadge active={product.isActive} />}
      facts={[
        showStock && {
          label: t('products.currentStock'),
          value: <StockCell value={stock} />,
          emphasis: true,
        },
        { label: t('products.unit'), value: unitName(product.unitKey) },
        showCost &&
          'lastPurchasePrice' in product && {
            label: t('products.lastPurchasePrice'),
            value: <LastPrice value={product.lastPurchasePrice} />,
          },
      ]}
      actions={actions}
    />
  );
}

/** Last purchase price, read-only (from purchases); "—" until the first purchase. */
function LastPrice({ value }: { value: string | null | undefined }) {
  return value ? <Money value={value} /> : <span className="text-fg-muted">—</span>;
}

/** Current stock (a quantity string) or "—" while unknown. */
function StockCell({ value }: { value: string | undefined }) {
  const format = useFormat();
  return value !== undefined ? (
    <span className="font-semibold">{format.quantity(value)}</span>
  ) : (
    <span className="text-fg-muted">—</span>
  );
}
