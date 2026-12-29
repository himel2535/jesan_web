'use client';

import { Plus, Users } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { useCustomers, useSalesmen, useSaveCustomer } from '../api';
import { Balance, Money, StatusBadge, useNameOf } from '../shared/display';
import { useListParams, useSetListParams } from '../shared/list-params';
import { ListToolbar } from '../shared/list-toolbar';
import { CustomerTotals } from './customer-totals';
import { DetailsLink, RowActions } from '../shared/row-actions';
import { PlaceFilters } from '../territory/place-filters';
import { ListEmpty, ListSkeleton, LoadError, Notice } from '../shared/states';
import type { Customer, CustomerSort } from '../types';

const buttonLink =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:opacity-90';

/** Due and credit limit appear only with `customer.due.view` AND when the API sends them. */
export function hasDueFields(c: Customer): c is Customer & { currentBalance: string } {
  return 'currentBalance' in c && c.currentBalance !== undefined;
}

/**
 * Customers (shops), 10 per page, searchable by name, phone and code. Without
 * `customer.due.view` there is no due or credit-limit column at all.
 */
export function CustomersList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership');
  const locale = useLocale();
  const format = useFormat();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const canManage = useCan('customer.manage');
  const canSeeDue = useCan('customer.due.view');
  const canDeactivate = useCan('customer.deactivate');
  // The salesmen list is for those who put salesmen in charge; others filter by place only.
  const canFilterSr = useCan('sr.assign');
  const salesmen = useSalesmen(slug, businessId, canFilterSr);
  const save = useSaveCustomer(slug, businessId);
  const [notice, setNotice] = useState<string | null>(null);
  const params = useListParams();
  const setParams = useSetListParams();
  const query = useCustomers(slug, businessId, params);
  const base = `/b/${encodeURIComponent(slug)}/customers`;
  const items = query.data?.items ?? [];
  const showDue = canSeeDue && items.some(hasDueFields);
  const showDelivered = canSeeDue && items.some((c) => c.deliveredAmount !== undefined);
  const showCollected = canSeeDue && items.some((c) => c.collectedAmount !== undefined);
  // Everyone with customer.view gets this one; still only a column when the API sent it (§11).
  const showPending = items.some((c) => c.pendingDeliveryQuantity !== undefined);
  const showSr = items.some((c) => c.sr !== undefined);
  const placeFiltered = Boolean(
    params.zoneId || params.territoryId || params.areaId || params.routeId || params.marketId,
  );
  const filtered = Boolean(
    params.search || params.active !== 'true' || placeFiltered || params.hasArea || params.srId,
  );
  const actions = (c: Customer) => (
    <>
      <DetailsLink href={`${base}/${c.id}`} name={nameOf(c)} />
      <RowActions
        name={nameOf(c)}
        isActive={c.isActive}
        editHref={canManage ? `${base}/${c.id}/edit` : undefined}
        canDeactivate={canDeactivate}
        onToggleActive={async (reason) => {
          await save.mutateAsync({ id: c.id, body: { isActive: !c.isActive, reason } });
          setNotice(t('common.statusChanged'));
        }}
      />
    </>
  );

  return (
    <div className="space-y-2">
      <CustomerTotals
        slug={slug}
        businessId={businessId}
        filters={{
          active: params.active,
          zoneId: params.zoneId,
          territoryId: params.territoryId,
          areaId: params.areaId,
          routeId: params.routeId,
          marketId: params.marketId,
          hasArea: params.hasArea,
          srId: params.srId,
        }}
      />
      <div className="flex flex-wrap items-end justify-between gap-1.5">
        <div className="min-w-0 flex-1">
          <ListToolbar searchPlaceholder={t('customers.searchPlaceholder')}>
            <PlaceFilters
              slug={slug}
              businessId={businessId}
              params={params}
              setParams={setParams}
            />
            {canFilterSr ? (
              <div>
                <label htmlFor="customer-sr" className="mb-1.5 block text-sm font-medium">
                  {t('sr.salesman')}
                </label>
                <select
                  id="customer-sr"
                  value={params.srId ?? ''}
                  onChange={(e) => setParams({ sr: e.target.value || undefined })}
                  className={inputClass}
                >
                  <option value="">{t('sr.allSalesmen')}</option>
                  {(salesmen.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div>
              <label htmlFor="customer-sort" className="mb-1.5 block text-sm font-medium">
                {t('customers.sortLabel')}
              </label>
              <select
                id="customer-sort"
                value={params.sort ?? 'area'}
                onChange={(e) =>
                  setParams({
                    sort: e.target.value === 'area' ? undefined : (e.target.value as CustomerSort),
                  })
                }
                className={inputClass}
              >
                <option value="area">{t('customers.sortArea')}</option>
                <option value="newest">{t('customers.sortNewest')}</option>
                <option value="name">{t('customers.sortName')}</option>
                {canSeeDue ? <option value="balance">{t('customers.sortBalance')}</option> : null}
              </select>
            </div>
          </ListToolbar>
        </div>
        {canManage ? (
          <Link href={`${base}/new`} prefetch={false} className={buttonLink}>
            <Plus aria-hidden className="size-4" />
            {t('customers.new')}
          </Link>
        ) : null}
      </div>

      <Notice>{notice}</Notice>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={Users}
          title={t('customers.emptyTitle')}
          description={t('customers.emptyDescription')}
          onClear={() =>
            setParams({
              search: undefined,
              active: undefined,
              zone: undefined,
              territory: undefined,
              area: undefined,
              route: undefined,
              market: undefined,
              hasArea: undefined,
              sr: undefined,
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
                        {t('common.code')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('common.name')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('common.phone')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('common.area')}
                      </th>
                      {showSr ? (
                        <th scope="col" className={table.th}>
                          {t('sr.short')}
                        </th>
                      ) : null}
                      {showPending ? (
                        <th scope="col" className={table.th}>
                          {t('sales.ledger.pendingDeliveryQuantity')}
                        </th>
                      ) : null}
                      {showDue ? (
                        <>
                          <th scope="col" className={table.th}>
                            {t('customers.currentBalance')}
                          </th>
                          <th scope="col" className={table.th}>
                            {t('customers.creditLimit')}
                          </th>
                        </>
                      ) : null}
                      {showDelivered ? (
                        <th scope="col" className={table.th}>
                          {t('sales.ledger.deliveredAmount')}
                        </th>
                      ) : null}
                      {showCollected ? (
                        <th scope="col" className={table.th}>
                          {t('sales.ledger.collectedAmount')}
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
                    {items.map((c) => (
                      <tr key={c.id} className={table.row}>
                        <td className={cn(table.td, 'font-mono text-xs whitespace-nowrap')}>
                          {c.code}
                        </td>
                        <th scope="row" className={cn(table.td, 'font-medium')}>
                          <Link
                            href={`${base}/${c.id}`}
                            prefetch={false}
                            className="hover:underline"
                          >
                            {nameOf(c)}
                          </Link>
                          {c.nameBn ? (
                            <span className="block text-xs font-normal text-fg-muted">
                              {locale === 'bn' ? c.nameEn : c.nameBn}
                            </span>
                          ) : null}
                        </th>
                        <td className={cn(table.td, 'whitespace-nowrap tabular-nums')}>
                          {c.phone}
                        </td>
                        <td className={table.td}>{c.area ? nameOf(c.area) : '—'}</td>
                        {showSr ? <td className={table.td}>{c.sr?.name ?? '—'}</td> : null}
                        {showPending ? (
                          <td className={cn(table.td, 'tabular-nums')}>
                            {c.pendingDeliveryQuantity !== undefined
                              ? format.quantity(c.pendingDeliveryQuantity)
                              : null}
                          </td>
                        ) : null}
                        {showDue ? (
                          <>
                            <td className={table.td}>
                              {hasDueFields(c) ? (
                                <Balance value={c.currentBalance} className="font-semibold" />
                              ) : null}
                            </td>
                            <td className={table.td}>
                              <CreditLimit value={c.creditLimit} />
                            </td>
                          </>
                        ) : null}
                        {showDelivered ? (
                          <td className={table.td}>
                            {c.deliveredAmount !== undefined ? (
                              <Money value={c.deliveredAmount} />
                            ) : null}
                          </td>
                        ) : null}
                        {showCollected ? (
                          <td className={table.td}>
                            {c.collectedAmount !== undefined ? (
                              <Money value={c.collectedAmount} className="font-semibold" />
                            ) : null}
                          </td>
                        ) : null}
                        <td className={table.td}>
                          <StatusBadge active={c.isActive} />
                        </td>
                        <td className={cn(table.td, 'py-2')}>
                          <div className="flex items-center justify-end gap-1">{actions(c)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((c) => (
                  <li key={c.id} className="rounded-card border border-border bg-surface p-2">
                    <Link
                      href={`${base}/${c.id}`}
                      prefetch={false}
                      className="block hover:underline"
                    >
                      <span className="flex items-start justify-between gap-1.5">
                        <span className="font-medium">{nameOf(c)}</span>
                        <StatusBadge active={c.isActive} />
                      </span>
                      <span className="mt-1 block text-xs text-fg-muted">
                        {c.code} · {c.phone}
                        {c.area ? ` · ${nameOf(c.area)}` : ''}
                        {c.sr ? ` · ${t('sr.inCharge', { name: c.sr.name })}` : ''}
                      </span>
                      {showDue && hasDueFields(c) ? (
                        <span className="mt-2 block text-sm">
                          <span className="text-fg-muted">{t('customers.currentBalance')}: </span>
                          <Balance value={c.currentBalance} className="font-semibold" />
                        </span>
                      ) : null}
                      {showDelivered && c.deliveredAmount !== undefined ? (
                        <span className="mt-1 block text-sm">
                          <span className="text-fg-muted">
                            {t('sales.ledger.deliveredAmount')}:{' '}
                          </span>
                          <Money value={c.deliveredAmount} />
                        </span>
                      ) : null}
                      {showCollected && c.collectedAmount !== undefined ? (
                        <span className="mt-1 block text-sm">
                          <span className="text-fg-muted">
                            {t('sales.ledger.collectedAmount')}:{' '}
                          </span>
                          <Money value={c.collectedAmount} className="font-semibold" />
                        </span>
                      ) : null}
                    </Link>
                    <div className="mt-1.5 flex items-center justify-end gap-1">{actions(c)}</div>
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

/** null = no limit. */
export function CreditLimit({ value }: { value: string | null | undefined }) {
  const t = useTranslations('dealership.customers');
  if (value === undefined) return null;
  return value === null ? (
    <span className="text-fg-muted">{t('noLimit')}</span>
  ) : (
    <Money value={value} />
  );
}
