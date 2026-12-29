'use client';

import { Plus, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Balance, Money, useNameOf } from '../../master-data/shared/display';
import { DetailsLink } from '../../master-data/shared/row-actions';
import { PrintLink } from '../print/shared';
import { ListPrintLink } from '../../statements/print-link';
import { ListEmpty, LoadError } from '../../master-data/shared/states';
import { useCollectionMethods, useCollections } from '../api';
import { ListSkeleton } from '../skeletons';
import {
  CustomerFilterPanel,
  CustomerFilterTrigger,
  StatusText,
  dateParam,
  useBusinessDay,
  useCustomerFilterController,
  useMethodLabel,
  useSetFilters,
} from '../shared';
import { NO_SALE_PLACE, SalePlaceFilterFields, SrName, hasSr, salePlaceFilters } from '../sr';
import type { CollectionFilters, CollectionRow } from '../types';
import { CollectionsSummaryCards } from './collection-summary-cards';

const buttonLink =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:opacity-90';

/** What the customer owes now, which the API sends with the row; empty for whoever may not see it. */
function CustomerDue({ customer }: { customer: CollectionRow['customer'] }) {
  if (customer.currentBalance === undefined) return null;
  return <Balance value={customer.currentBalance} className="font-semibold" />;
}

function useCollectionFilters(): CollectionFilters {
  const p = useSearchParams();
  const status = p.get('status');
  return {
    customerId: p.get('customerId') || undefined,
    orderId: p.get('orderId') || undefined,
    ...salePlaceFilters(p),
    method: p.get('method') || undefined,
    status: status === 'active' || status === 'void' ? status : undefined,
    from: dateParam(p, 'from'),
    to: dateParam(p, 'to'),
    page: parsePageParam(p.get('page')),
  };
}

/** Collections, 10 per page, newest first (`collection.view`). */
export function CollectionsList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.sales.collections');
  const tp = useTranslations('dealership.sales.print');
  const tc = useTranslations('dealership.sales.common');
  const tf = useTranslations('dealership.sales.filters');
  const ts = useTranslations('dealership.sales');
  const td = useTranslations('dealership.common');
  const tcust = useTranslations('dealership.customers');
  const tsr = useTranslations('dealership.sr');
  const id = useId();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const canCreate = useCan('collection.create');
  const canSeeDue = useCan('customer.due.view');
  const filters = useCollectionFilters();
  const query = useCollections(slug, businessId, filters);
  const methods = useCollectionMethods(slug, businessId, canCreate);
  const customerFilter = useCustomerFilterController();
  const base = `/b/${encodeURIComponent(slug)}/collections`;

  const items = query.data?.items ?? [];
  const showSr = hasSr(items);
  const filtered = Boolean(
    filters.status ||
    filters.customerId ||
    filters.method ||
    filters.from ||
    filters.to ||
    filters.srId ||
    filters.territoryId ||
    filters.areaId,
  );

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  return (
    <div className="space-y-2">
      <CollectionsSummaryCards slug={slug} businessId={businessId} />

      <div className="flex flex-wrap items-end gap-1.5">
        <div className="flex flex-wrap items-end gap-1.5">
          <div className="pb-0.5">
            <CustomerFilterTrigger customerId={filters.customerId} controller={customerFilter} />
          </div>
          <div>
            {label(`${id}-from`, tf('from'))}
            <input
              id={`${id}-from`}
              type="date"
              value={filters.from ?? ''}
              max={filters.to}
              onChange={(e) => setFilters({ from: e.target.value || undefined })}
              className={inputClass}
            />
          </div>
          <div>
            {label(`${id}-to`, tf('to'))}
            <input
              id={`${id}-to`}
              type="date"
              value={filters.to ?? ''}
              min={filters.from}
              onChange={(e) => setFilters({ to: e.target.value || undefined })}
              className={inputClass}
            />
          </div>
          {methods.data && methods.data.length > 0 ? (
            <div>
              {label(`${id}-method`, t('method'))}
              <select
                id={`${id}-method`}
                value={filters.method ?? ''}
                onChange={(e) => setFilters({ method: e.target.value || undefined })}
                className={inputClass}
              >
                <option value="">{t('methodAll')}</option>
                {methods.data.map((m) => (
                  <option key={m} value={m}>
                    {methodLabel(m)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div>
            {label(`${id}-status`, ts('status.label'))}
            <select
              id={`${id}-status`}
              value={filters.status ?? ''}
              onChange={(e) => setFilters({ status: e.target.value || undefined })}
              className={inputClass}
            >
              <option value="">{ts('status.all')}</option>
              <option value="active">{ts('status.active')}</option>
              <option value="void">{ts('status.void')}</option>
            </select>
          </div>
          <SalePlaceFilterFields
            slug={slug}
            businessId={businessId}
            idPrefix={id}
            value={filters}
            onChange={setFilters}
          />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <ListPrintLink />
          {canCreate ? (
            <Link href={`${base}/new`} prefetch={false} className={buttonLink}>
              <Plus aria-hidden className="size-4" />
              {t('new')}
            </Link>
          ) : null}
        </div>
      </div>

      <CustomerFilterPanel
        slug={slug}
        businessId={businessId}
        customerId={filters.customerId}
        controller={customerFilter}
      />

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={Wallet}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
          onClear={() =>
            setFilters({
              status: undefined,
              customerId: undefined,
              method: undefined,
              from: undefined,
              to: undefined,
              ...NO_SALE_PLACE,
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
                        {tc('date')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tc('customer')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('method')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tc('amount')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('freightAmount')}
                      </th>
                      {canSeeDue ? (
                        <th scope="col" className={table.th}>
                          {tcust('currentBalance')}
                        </th>
                      ) : null}
                      <th scope="col" className={table.th}>
                        {tc('order')}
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
                    {items.map((c) => {
                      const href = `${base}/${c.id}`;
                      const prefetch = () => router.prefetch(href);
                      return (
                        <tr
                          key={c.id}
                          className={table.row}
                          onMouseEnter={prefetch}
                          onFocus={prefetch}
                        >
                          <th
                            scope="row"
                            className={cn(table.td, 'font-mono font-medium whitespace-nowrap')}
                          >
                            <Link href={href} prefetch={false} className="hover:underline">
                              {c.code}
                            </Link>
                          </th>
                          <td className={cn(table.td, 'whitespace-nowrap')}>
                            {day(c.collectionDate)}
                          </td>
                          <td className={table.td}>{nameOf(c.customer)}</td>
                          <td className={table.td}>{methodLabel(c.method, c.account)}</td>
                          <td className={table.td}>
                            <Money value={c.amount} className="font-semibold" />
                          </td>
                          <td className={table.td}>
                            <Money value={c.freightAmount} />
                          </td>
                          {canSeeDue ? (
                            <td className={table.td}>
                              <CustomerDue customer={c.customer} />
                            </td>
                          ) : null}
                          <td className={cn(table.td, 'font-mono')}>{c.order?.code ?? '—'}</td>
                          {showSr ? (
                            <td className={table.td}>
                              <SrName sr={c.sr} />
                            </td>
                          ) : null}
                          <td className={table.td}>
                            <StatusText status={c.status} />
                          </td>
                          <td className={cn(table.td, 'py-2 text-right')}>
                            <span className="inline-flex gap-2">
                              <PrintLink
                                href={`${href}/receipt`}
                                label={tp('printReceipt')}
                                ariaLabel={tp('printReceiptFor', { code: c.code })}
                                compact
                              />
                              <DetailsLink href={href} name={c.code} />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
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
                        <span className="font-mono font-medium">{c.code}</span>
                        <StatusText status={c.status} />
                      </span>
                      <span className="mt-1 block text-xs text-fg-muted">
                        {day(c.collectionDate)} · {nameOf(c.customer)} ·{' '}
                        {methodLabel(c.method, c.account)}
                        {c.sr ? ` · ${tsr('short')}: ${c.sr.name}` : null}
                      </span>
                    </Link>
                    <p className="mt-2 text-sm">
                      <span className="text-fg-muted">{tc('amount')}: </span>
                      <Money value={c.amount} className="font-semibold" />
                    </p>
                    <p className="mt-1 text-sm">
                      <span className="text-fg-muted">{t('freightAmount')}: </span>
                      <Money value={c.freightAmount} />
                    </p>
                    {canSeeDue ? (
                      <p className="mt-1 text-sm">
                        <span className="text-fg-muted">{tcust('currentBalance')}: </span>
                        <CustomerDue customer={c.customer} />
                      </p>
                    ) : null}
                    <div className="mt-1.5 flex justify-end gap-2">
                      <PrintLink
                        href={`${base}/${c.id}/receipt`}
                        label={tp('printReceipt')}
                        ariaLabel={tp('printReceiptFor', { code: c.code })}
                        compact
                      />
                      <DetailsLink href={`${base}/${c.id}`} name={c.code} />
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
