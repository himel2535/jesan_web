'use client';

import { BookOpen, History, Scale, Shield, Truck, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney } from '@/core/lib/money';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { useSupplierLedger } from '../api';
import { Balance, Money } from '../shared/display';
import { ListSkeleton, LoadError } from '../shared/states';
import { SupplierCreditLimit } from './suppliers-list';
import { dateParam, useBusinessDay, useSetFilters } from '../../sales/shared';
import type { SupplierLedgerEntry } from '../types';
import { ListPrintLink } from '../../statements/print-link';

/**
 * One supplier's ledger (`supplier.due.view`): every change of the balance, newest first.
 * Purchases and supplier payments appear side by side, like `CustomerLedger`.
 */
export function SupplierLedger({
  slug,
  businessId,
  supplierId,
}: {
  slug: string;
  businessId: string;
  supplierId: string;
}) {
  const t = useTranslations('dealership.purchases.ledger');
  const tc = useTranslations('dealership.sales.common');
  const tf = useTranslations('dealership.sales.filters');
  const id = useId();
  const day = useBusinessDay();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const canSeePurchases = useCan('purchase.view');
  const canSeePayments = useCan('supplier.payment.view');
  const filters = {
    from: dateParam(params, 'from'),
    to: dateParam(params, 'to'),
    page: parsePageParam(params.get('page')),
  };
  const query = useSupplierLedger(slug, businessId, supplierId, filters);
  const base = `/b/${encodeURIComponent(slug)}`;

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const { supplier, items } = query.data;

  const canOpen = (kind: SupplierLedgerEntry['source']['type']) =>
    kind === 'purchase' ? canSeePurchases : canSeePayments;
  const hrefOf = (entry: SupplierLedgerEntry) =>
    `${base}/${entry.source.type === 'purchase' ? 'purchases' : 'supplier-payments'}/${entry.source.id}`;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Tile
          icon={<History aria-hidden className="size-3.5" />}
          label={t('openingBalance')}
          value={<Balance value={supplier.openingBalance} />}
        />
        <Tile
          icon={<Truck aria-hidden className="size-3.5" />}
          label={t('purchasedAmount')}
          value={<Money value={supplier.purchasedAmount} />}
        />
        <Tile
          icon={<Wallet aria-hidden className="size-3.5" />}
          label={t('paidAmount')}
          value={<Money value={supplier.paidAmount} />}
        />
        <Tile
          highlighted
          icon={<Scale aria-hidden className="size-3.5" />}
          label={t('currentBalance')}
          value={<Balance value={supplier.currentBalance} />}
        />
        <Tile
          icon={<Shield aria-hidden className="size-3.5" />}
          label={t('creditLimit')}
          value={<SupplierCreditLimit value={supplier.creditLimit} />}
        />
      </div>

      <div className="flex flex-wrap items-end gap-3">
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
            className={cn(
              'overflow-x-auto rounded-card border border-border bg-surface',
              query.isPlaceholderData && 'opacity-60',
            )}
            aria-busy={query.isFetching}
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t('entryDate')}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t('kind')}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t('source')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {tc('amount')}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {t('reason')}
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    {tc('createdBy')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((entry) => (
                  <tr key={entry.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 whitespace-nowrap">{day(entry.entryDate)}</td>
                    <td className="px-4 py-3">{t(`kinds.${entry.kind}`)}</td>
                    <th scope="row" className="px-4 py-3 font-mono font-medium">
                      {canOpen(entry.source.type) ? (
                        <Link href={hrefOf(entry)} prefetch={false} className="hover:underline">
                          {entry.source.code}
                        </Link>
                      ) : (
                        entry.source.code
                      )}
                    </th>
                    <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                      <SignedAmount value={entry.amount} />
                    </td>
                    <td className="px-4 py-3">{entry.reason ?? '—'}</td>
                    <td className="px-4 py-3 text-fg-muted">{entry.createdBy.name}</td>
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

function Tile({
  icon,
  label,
  value,
  highlighted,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  highlighted?: boolean;
}) {
  return (
    <div
      className={cn(
        'rounded-card border border-border bg-surface p-3',
        highlighted && 'border-primary',
      )}
    >
      <p className="flex items-center gap-1.5 text-xs text-fg-muted">
        {icon}
        {label}
      </p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

/**
 * A signed ledger amount: shown from the money-movement side, the opposite of the API's
 * balance-effect sign (positive means we owe the supplier more). Money going out (a payment, or
 * any entry that reduces what we owe) shows "+"; buying on credit shows "−". Nothing is
 * calculated — only the displayed sign is flipped.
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
