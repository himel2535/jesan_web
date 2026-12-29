'use client';

import { Truck } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE } from '@/core/ui/pagination-logic';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { useSaveSupplier, useSuppliers } from '../api';
import { ActiveBadge, Balance, Money, StatusBadge, useNameOf } from '../shared/display';
import { useListParams, useSetListParams } from '../shared/list-params';
import { ListToolbar } from '../shared/list-toolbar';
import { DetailsLink, RowActions } from '../shared/row-actions';
import { ListEmpty, ListSkeleton, LoadError, Notice } from '../shared/states';
import type { Supplier } from '../types';
import { SupplierTotals } from './supplier-totals';

/** Due, limit and totals appear only with `supplier.due.view` AND when the API sends them. */
export function hasSupplierDueFields(s: Supplier): s is Supplier & { currentBalance: string } {
  return 'currentBalance' in s && s.currentBalance !== undefined;
}

/** null = no limit. */
export function SupplierCreditLimit({ value }: { value: string | null | undefined }) {
  const t = useTranslations('dealership.suppliers');
  if (value === undefined) return null;
  return value === null ? (
    <span className="text-fg-muted">{t('noLimit')}</span>
  ) : (
    <Money value={value} />
  );
}

function PrincipalBadge() {
  const t = useTranslations('dealership.suppliers');
  return (
    <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-fg-muted">
      {t('principal')}
    </span>
  );
}

/**
 * Suppliers, 10 per page, searchable by name, phone and code. Suppliers are created in the
 * software now (no fixed/"constant" list); without `supplier.due.view` there is no due or
 * credit-limit column at all.
 */
export function SuppliersList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership');
  const locale = useLocale();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const canManage = useCan('supplier.manage');
  const canSeeDue = useCan('supplier.due.view');
  const canDeactivate = useCan('supplier.deactivate');
  const save = useSaveSupplier(slug, businessId);
  const [notice, setNotice] = useState<string | null>(null);
  const params = useListParams();
  const setParams = useSetListParams();
  const query = useSuppliers(slug, businessId, params);
  const base = `/b/${encodeURIComponent(slug)}/suppliers`;
  const items = query.data?.items ?? [];
  const showDue = canSeeDue && items.some(hasSupplierDueFields);
  const filtered = Boolean(params.search || params.active !== 'true');
  const actions = (s: Supplier, variant?: 'link') => (
    <>
      <DetailsLink href={`${base}/${s.id}`} name={nameOf(s)} variant={variant} />
      <RowActions
        name={nameOf(s)}
        isActive={s.isActive}
        editHref={canManage ? `${base}/${s.id}/edit` : undefined}
        canDeactivate={canDeactivate}
        onToggleActive={async (reason) => {
          await save.mutateAsync({ id: s.id, body: { isActive: !s.isActive, reason } });
          setNotice(t('common.statusChanged'));
        }}
      />
    </>
  );

  return (
    <div className="space-y-2">
      {canSeeDue ? <SupplierTotals slug={slug} businessId={businessId} /> : null}
      <ListToolbar
        searchPlaceholder={t('suppliers.searchPlaceholder')}
        create={canManage ? { label: t('suppliers.new'), href: `${base}/new` } : null}
      />

      <Notice>{notice}</Notice>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={Truck}
          title={t('suppliers.emptyTitle')}
          description={t('suppliers.emptyDescription')}
          onClear={() => setParams({ search: undefined, active: undefined })}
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
                      {showDue ? (
                        <>
                          <th scope="col" className={table.th}>
                            {t('suppliers.currentBalance')}
                          </th>
                          <th scope="col" className={table.th}>
                            {t('suppliers.creditLimit')}
                          </th>
                        </>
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
                    {items.map((s) => (
                      <tr key={s.id} className={table.row}>
                        <td className={cn(table.td, 'font-mono text-xs whitespace-nowrap')}>
                          {s.code}
                        </td>
                        <th scope="row" className={cn(table.td, 'font-medium')}>
                          <Link
                            href={`${base}/${s.id}`}
                            prefetch={false}
                            className="hover:underline"
                          >
                            {nameOf(s)}
                          </Link>
                          {s.isPrincipal ? (
                            <span className="ml-2 inline-block align-middle">
                              <PrincipalBadge />
                            </span>
                          ) : null}
                          {s.nameBn ? (
                            <span className="block text-xs font-normal text-fg-muted">
                              {locale === 'bn' ? s.nameEn : s.nameBn}
                            </span>
                          ) : null}
                        </th>
                        <td className={cn(table.td, 'whitespace-nowrap tabular-nums')}>
                          {s.phone ?? '—'}
                        </td>
                        {showDue ? (
                          <>
                            <td className={table.td}>
                              {hasSupplierDueFields(s) ? (
                                <Balance value={s.currentBalance} className="font-semibold" />
                              ) : null}
                            </td>
                            <td className={table.td}>
                              <SupplierCreditLimit value={s.creditLimit} />
                            </td>
                          </>
                        ) : null}
                        <td className={table.td}>
                          <StatusBadge active={s.isActive} />
                        </td>
                        <td className={cn(table.td, 'py-2')}>
                          <div className="flex items-center justify-end gap-1">{actions(s)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((s) => (
                  <MobileCard
                    key={s.id}
                    href={`${base}/${s.id}`}
                    title={
                      <span className="flex flex-wrap items-center gap-2">
                        {nameOf(s)}
                        {s.isPrincipal ? <PrincipalBadge /> : null}
                      </span>
                    }
                    meta={[s.code, s.phone].filter(Boolean).join(' · ')}
                    badge={<ActiveBadge active={s.isActive} />}
                    facts={
                      showDue && hasSupplierDueFields(s)
                        ? [
                            {
                              label: t('suppliers.currentBalance'),
                              value: <Balance value={s.currentBalance} />,
                              emphasis: true,
                            },
                            {
                              label: t('suppliers.creditLimit'),
                              value: <SupplierCreditLimit value={s.creditLimit} />,
                            },
                          ]
                        : []
                    }
                    actions={actions(s, 'link')}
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
