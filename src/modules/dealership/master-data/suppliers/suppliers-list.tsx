'use client';

import { Plus, Truck } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { useSaveSupplier, useSuppliers } from '../api';
import { Balance, Money, StatusBadge, useNameOf } from '../shared/display';
import { useListParams, useSetListParams } from '../shared/list-params';
import { ListToolbar } from '../shared/list-toolbar';
import { DetailsLink, RowActions } from '../shared/row-actions';
import { ListEmpty, ListSkeleton, LoadError, Notice } from '../shared/states';
import type { Supplier } from '../types';

const buttonLink =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:opacity-90';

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
  const actions = (s: Supplier) => (
    <>
      <DetailsLink href={`${base}/${s.id}`} name={nameOf(s)} />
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <ListToolbar searchPlaceholder={t('suppliers.searchPlaceholder')} />
        </div>
        {canManage ? (
          <Link href={`${base}/new`} prefetch={false} className={buttonLink}>
            <Plus aria-hidden className="size-4" />
            {t('suppliers.new')}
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
          icon={Truck}
          title={t('suppliers.emptyTitle')}
          description={t('suppliers.emptyDescription')}
          onClear={() => setParams({ search: undefined, active: undefined })}
        />
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className="overflow-x-auto rounded-card border border-border bg-surface">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-fg-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t('common.code')}
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t('common.name')}
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t('common.phone')}
                      </th>
                      {showDue ? (
                        <>
                          <th scope="col" className="px-4 py-3 text-right font-medium">
                            {t('suppliers.currentBalance')}
                          </th>
                          <th scope="col" className="px-4 py-3 text-right font-medium">
                            {t('suppliers.creditLimit')}
                          </th>
                        </>
                      ) : null}
                      <th scope="col" className="px-4 py-3 font-medium">
                        {t('common.status')}
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        {t('common.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((s) => (
                      <tr
                        key={s.id}
                        className="border-b border-border last:border-0 hover:bg-surface-muted"
                      >
                        <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">{s.code}</td>
                        <th scope="row" className="px-4 py-3 font-medium">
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
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                          {s.phone ?? '—'}
                        </td>
                        {showDue ? (
                          <>
                            <td className="px-4 py-3 text-right">
                              {hasSupplierDueFields(s) ? (
                                <Balance value={s.currentBalance} className="font-semibold" />
                              ) : null}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <SupplierCreditLimit value={s.creditLimit} />
                            </td>
                          </>
                        ) : null}
                        <td className="px-4 py-3">
                          <StatusBadge active={s.isActive} />
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex items-center justify-end gap-1">{actions(s)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((s) => (
                  <li key={s.id} className="rounded-card border border-border bg-surface p-4">
                    <Link
                      href={`${base}/${s.id}`}
                      prefetch={false}
                      className="block hover:underline"
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span className="flex flex-wrap items-center gap-2 font-medium">
                          {nameOf(s)}
                          {s.isPrincipal ? <PrincipalBadge /> : null}
                        </span>
                        <StatusBadge active={s.isActive} />
                      </span>
                      <span className="mt-1 block text-xs text-fg-muted">
                        {s.code}
                        {s.phone ? ` · ${s.phone}` : ''}
                      </span>
                      {showDue && hasSupplierDueFields(s) ? (
                        <span className="mt-2 block text-sm">
                          <span className="text-fg-muted">{t('suppliers.currentBalance')}: </span>
                          <Balance value={s.currentBalance} className="font-semibold" />
                        </span>
                      ) : null}
                    </Link>
                    <div className="mt-3 flex items-center justify-end gap-1">{actions(s)}</div>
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
