'use client';

import { BookOpen, Scale, Shield, Truck, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney } from '@/core/lib/money';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { table } from '@/core/ui/list';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { Balance, Money } from '../../master-data/shared/display';
import { LoadError } from '../../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../../dashboard/summary-tile';
import { useCustomerLedger } from '../api';
import { ListSkeleton } from '../skeletons';
import { dateParam, useBusinessDay, useSetFilters } from '../shared';
import type { LedgerEntry } from '../types';
import { ListPrintLink } from '../../statements/print-link';

/**
 * One customer's ledger (`customer.due.view`): every change of the balance, newest first.
 *
 * Every number comes from the API. There is no running-balance column: the API stores no
 * `balance_after`, because correcting the opening balance would make old numbers wrong
 * (docs/plans/step-5b.md decision 2). The summary carries today's balance instead.
 */
export function CustomerLedger({
  slug,
  businessId,
  customerId,
}: {
  slug: string;
  businessId: string;
  customerId: string;
}) {
  const t = useTranslations('dealership.sales.ledger');
  const tc = useTranslations('dealership.sales.common');
  const tf = useTranslations('dealership.sales.filters');
  const id = useId();
  const day = useBusinessDay();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const canSeeDeliveries = useCan('delivery.view');
  const canSeeCollections = useCan('collection.view');
  const filters = {
    from: dateParam(params, 'from'),
    to: dateParam(params, 'to'),
    page: parsePageParam(params.get('page')),
  };
  const query = useCustomerLedger(slug, businessId, customerId, filters);
  const base = `/b/${encodeURIComponent(slug)}`;

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const { customer, items } = query.data;

  const canOpen = (kind: LedgerEntry['source']['type']) =>
    kind === 'delivery' ? canSeeDeliveries : canSeeCollections;
  const hrefOf = (entry: LedgerEntry) =>
    `${base}/${entry.source.type === 'delivery' ? 'deliveries' : 'collections'}/${entry.source.id}`;

  return (
    <div className="space-y-2">
      <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <SummaryTile
          hue="blue"
          icon={<Wallet aria-hidden className="size-3.5" />}
          label={t('openingBalance')}
          value={<Balance value={customer.openingBalance} />}
        />
        <SummaryTile
          hue="green"
          icon={<Truck aria-hidden className="size-3.5" />}
          label={t('deliveredAmount')}
          value={<Money value={customer.deliveredAmount} />}
        />
        <SummaryTile
          hue="purple"
          icon={<Wallet aria-hidden className="size-3.5" />}
          label={t('collectedAmount')}
          value={<Money value={customer.collectedAmount} />}
        />
        <SummaryTile
          hue="orange"
          icon={<Scale aria-hidden className="size-3.5" />}
          label={t('currentBalance')}
          value={<Balance value={customer.currentBalance} />}
          highlighted
        />
        <SummaryTile
          hue="blue"
          icon={<Shield aria-hidden className="size-3.5" />}
          label={t('creditLimit')}
          value={
            customer.creditLimit === null ? (
              <span className="text-[var(--dash-fg-muted)]">{t('noLimit')}</span>
            ) : (
              <Money value={customer.creditLimit} />
            )
          }
        />
      </SummaryTileGrid>

      <div className="flex flex-wrap items-end gap-1.5">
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
        <ListPrintLink />
      </div>

      {items.length === 0 ? (
        <EmptyState icon={BookOpen} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : (
        <>
          <p className="text-sm text-fg-muted">{t('amountHint')}</p>
          <div
            className={cn(table.wrap, query.isPlaceholderData && 'opacity-60')}
            aria-busy={query.isFetching}
          >
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th scope="col" className={table.th}>
                    {t('entryDate')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('kind')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('source')}
                  </th>
                  <th scope="col" className={cn(table.th, 'text-right')}>
                    {tc('amount')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('reason')}
                  </th>
                  <th scope="col" className={table.th}>
                    {tc('createdBy')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((entry) => (
                  <tr key={entry.id} className={table.row}>
                    <td className={cn(table.td, 'whitespace-nowrap')}>{day(entry.entryDate)}</td>
                    <td className={table.td}>{t(`kinds.${entry.kind}`)}</td>
                    <th scope="row" className={cn(table.td, 'font-mono font-medium')}>
                      {canOpen(entry.source.type) ? (
                        <Link href={hrefOf(entry)} prefetch={false} className="hover:underline">
                          {entry.source.code}
                        </Link>
                      ) : (
                        entry.source.code
                      )}
                    </th>
                    <td className={cn(table.td, 'text-right whitespace-nowrap tabular-nums')}>
                      <SignedAmount value={entry.amount} />
                    </td>
                    <td className={table.td}>{entry.reason ?? '—'}</td>
                    <td className={cn(table.td, 'text-fg-muted')}>{entry.createdBy.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </div>
  );
}

/**
 * A signed ledger amount: shown from the money-movement side, the opposite of the API's
 * balance-effect sign (`amount` positive means the customer owes more). Money coming in
 * (collection, or any entry that reduces what the customer owes) shows "+"; money going
 * out on credit (delivery, or any entry that increases what the customer owes) shows "−".
 * Nothing is calculated — only the displayed sign is flipped.
 */
function SignedAmount({ value }: { value: string }) {
  const format = useFormat();
  const negative = isNegativeMoney(value);
  return (
    <span>
      {negative ? '+' : '−'}
      {format.money(absoluteMoney(value))}
    </span>
  );
}
