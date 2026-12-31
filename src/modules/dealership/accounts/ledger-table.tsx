'use client';

import { BookOpen } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { Pill } from '@/core/ui/pill';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { LoadError } from '../master-data/shared/states';
import { Money } from '../master-data/shared/display';
import { currentFiscalYearRange } from '../fiscal-period';
import { PrintLink } from '../sales/print/shared';
import { ledgerVoucherHref } from '../vouchers/ledger-voucher-path';
import { useAccountsLedger } from './api';
import { useBusinessDay, useMethodLabel, useSetFilters, dateParam } from './shared';
import { LEDGER_ENTRY_TYPES, type LedgerFilters } from './types';

export function LedgerTable({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.accounts');
  const tv = useTranslations('dealership.vouchers');
  const id = useId();
  const day = useBusinessDay();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();

  // Same default window as the summary above it: the fiscal year, so the owner sees the whole
  // year's entries on first view instead of only the current month.
  const fiscalYear = currentFiscalYearRange();
  const filters: LedgerFilters = {
    from: dateParam(params, 'from') ?? fiscalYear.from,
    to: dateParam(params, 'to') ?? fiscalYear.to,
    type: params.get('type') || undefined,
    page: parsePageParam(params.get('page')),
  };

  const query = useAccountsLedger(slug, businessId, filters);

  if (query.isError) {
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-1.5">
        <div>
          <label htmlFor={`${id}-type`} className="mb-1.5 block text-sm font-medium text-fg">
            {t('ledger.typeFilter')}
          </label>
          <select
            id={`${id}-type`}
            value={filters.type ?? ''}
            onChange={(e) => setFilters({ type: e.target.value || undefined })}
            className={inputClass}
          >
            <option value="">{t('ledger.allTypes')}</option>
            {LEDGER_ENTRY_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`ledger.types.${type}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {query.isPending ? (
        <TableSkeleton />
      ) : query.data.items.length === 0 ? (
        <EmptyState icon={BookOpen} title={t('ledger.empty')} />
      ) : (
        <>
          <div
            className={cn(table.wrap, query.isPlaceholderData && 'opacity-60')}
            aria-busy={query.isFetching}
          >
            {isDesktop ? (
              <table className={table.table}>
                <thead className={table.head}>
                  <tr>
                    <th scope="col" className={table.th}>
                      {t('ledger.col.date')}
                    </th>
                    <th scope="col" className={table.th}>
                      {t('ledger.col.type')}
                    </th>
                    <th scope="col" className={table.th}>
                      {t('ledger.col.direction')}
                    </th>
                    <th scope="col" className={table.th}>
                      {t('ledger.col.method')}
                    </th>
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('ledger.col.amount')}
                    </th>
                    <th scope="col" className={table.th}>
                      {t('ledger.col.status')}
                    </th>
                    <th scope="col" className={table.th}>
                      {t('ledger.col.note')}
                    </th>
                    <th scope="col" className={table.th}>
                      <span className="sr-only">{tv('print')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.items.map((item) => (
                    <tr
                      key={item.id}
                      className={cn(table.row, item.status === 'void' && 'line-through opacity-60')}
                    >
                      <td className={cn(table.td, 'whitespace-nowrap')}>{day(item.entryDate)}</td>
                      <td className={table.td}>{t(`ledger.types.${item.type}`)}</td>
                      <td className={table.td}>
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                            item.direction === 'in'
                              ? 'bg-success/10 text-success'
                              : 'bg-danger/10 text-danger',
                          )}
                        >
                          {t(`ledger.direction.${item.direction}`)}
                        </span>
                      </td>
                      <td className={table.td}>
                        {item.method ? methodLabel(item.method, item.account) : ''}
                      </td>
                      <td className={cn(table.td, 'text-right tabular-nums')}>
                        <Money value={item.amount} />
                      </td>
                      <td className={table.td}>
                        {item.status === 'void' ? (
                          <span className="inline-flex items-center rounded-full bg-danger/10 px-2 py-0.5 text-xs font-medium text-danger">
                            {t('ledger.status.void')}
                          </span>
                        ) : null}
                      </td>
                      <td className={cn(table.td, 'max-w-48 truncate text-fg-muted')}>
                        {item.note}
                      </td>
                      <td className={cn(table.td, 'py-2 text-right')}>
                        <RowVoucher
                          href={ledgerVoucherHref(slug, item)}
                          label={tv('print')}
                          ariaLabel={tv('printFor', {
                            code: item.code ?? t(`ledger.types.${item.type}`),
                          })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <CardList>
                {query.data.items.map((item) => {
                  const voucher = ledgerVoucherHref(slug, item);
                  const typeName = t(`ledger.types.${item.type}`);
                  return (
                    <MobileCard
                      key={item.id}
                      className={item.status === 'void' ? 'opacity-60' : undefined}
                      title={typeName}
                      meta={[
                        day(item.entryDate),
                        item.method ? methodLabel(item.method, item.account) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      badge={
                        <span className="flex flex-col items-end gap-1">
                          <Pill tone={item.direction === 'in' ? 'success' : 'danger'}>
                            {t(`ledger.direction.${item.direction}`)}
                          </Pill>
                          {item.status === 'void' ? (
                            <Pill tone="neutral">{t('ledger.status.void')}</Pill>
                          ) : null}
                        </span>
                      }
                      facts={[
                        {
                          label: t('ledger.col.amount'),
                          value: <Money value={item.amount} />,
                          emphasis: true,
                          wide: true,
                        },
                        Boolean(item.note) && {
                          label: t('ledger.col.note'),
                          value: <span className="font-normal text-fg-muted">{item.note}</span>,
                          wide: true,
                        },
                      ]}
                      actions={
                        voucher ? (
                          <PrintLink
                            href={voucher}
                            label={tv('print')}
                            ariaLabel={tv('printFor', { code: item.code ?? typeName })}
                          />
                        ) : null
                      }
                    />
                  );
                })}
              </CardList>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </div>
  );
}

function RowVoucher({
  href,
  label,
  ariaLabel,
}: {
  href: string | null;
  label: string;
  ariaLabel: string;
}) {
  return href ? <PrintLink href={href} label={label} ariaLabel={ariaLabel} compact /> : null;
}

function TableSkeleton() {
  return (
    <div className="relative overflow-x-auto rounded-card border border-border bg-surface">
      <div className="space-y-1.5 p-2">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-8 animate-pulse rounded bg-surface-muted" />
        ))}
      </div>
    </div>
  );
}
