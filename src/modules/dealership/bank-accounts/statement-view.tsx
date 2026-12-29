'use client';

import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  CreditCard,
  Landmark,
  Pencil,
  Scale,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import { useCan } from '@/core/auth/can';
import { isNegativeMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { ListSkeleton } from '@/core/ui/skeleton';
import { FilterDate } from '@/core/ui/filter-bar';
import { FilterBar, KpiGrid, KpiStat, flowClass, table } from '../capital/ui';
import { dateParam, useBusinessDay, useSetFilters } from '../expenses/shared';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useMethodLabel } from '../sales/shared';
import { AccountForm } from './account-form';
import { useAccountStatement, usePaymentAccounts } from './api';
import { accountText } from './label';

/**
 * One account: what it is and holds now (with an Edit button for `payment.account.manage`), and
 * its money in and out over a period, to hold against the bank's own statement.
 */
export function StatementView({
  slug,
  businessId,
  accountId,
}: {
  slug: string;
  businessId: string;
  accountId: string;
}) {
  const t = useTranslations('dealership.bankAccounts.statement');
  const ta = useTranslations('dealership.bankAccounts');
  const tc = useTranslations('dealership.common');
  const tl = useTranslations('dealership.accounts.ledger');
  const id = useId();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const filters = {
    from: dateParam(params, 'from'),
    to: dateParam(params, 'to'),
    page: parsePageParam(params.get('page')),
  };
  const query = useAccountStatement(slug, businessId, accountId, filters);
  // The form needs the whole number, which only the list gives, and only to who may edit.
  const canManage = useCan('payment.account.manage');
  const list = usePaymentAccounts(slug, businessId, canManage);
  const editable = list.data?.items.find((account) => account.id === accountId);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;
  const { account } = data;
  const bank = account.channel === 'bank';
  // What the account is: a short, readable strip. What it holds: figure cards, apart from that,
  // so the money (and the room still left on a CC/OD limit) stands out instead of hiding in a grid.
  const identity: [string, ReactNode][] = [
    [ta('col.bank'), account.bankName ?? methodLabel(account.channel)],
    ...(bank ? [[ta('col.branch'), account.branchName ?? '—'] as [string, ReactNode]] : []),
    [ta('col.type'), bank ? ta(`types.${account.accountType ?? 'unset'}`) : ta('types.mobile')],
    [ta('form.accountName'), account.accountName],
  ];
  const hasLimit = account.overdraftLimit !== null && account.available !== null;

  const dateInput = (key: 'from' | 'to', value: string) => (
    <FilterDate
      id={`${id}-${key}`}
      label={t(key)}
      value={value}
      chip={false}
      className="flex-1 md:flex-none"
      onChange={(next) => setFilters({ [key]: next })}
    />
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-1.5">
        <p className="font-medium">
          {accountText(account)}
          {account.isActive ? null : (
            <span className="ml-2 text-xs font-medium text-danger">{ta('inactive')}</span>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/b/${encodeURIComponent(slug)}/bank-accounts`}
            prefetch={false}
            className="inline-flex min-h-10 items-center text-sm font-medium underline"
          >
            {t('back')}
          </Link>
          {editable ? (
            <Button
              onClick={() => {
                setNotice(null);
                setEditing(true);
              }}
            >
              <Pencil aria-hidden className="size-4" />
              {tc('edit')}
            </Button>
          ) : null}
        </div>
      </div>
      <div role="status">
        {notice ? <p className="text-sm font-medium text-success">{notice}</p> : null}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-card border border-border bg-surface p-3 sm:grid-cols-4">
        {identity.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-fg-muted">{label}</dt>
            <dd className="font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <KpiGrid columns={hasLimit ? 'sm:grid-cols-3' : 'sm:grid-cols-1'}>
        <KpiStat
          hue={isNegativeMoney(account.balance) ? 'orange' : 'blue'}
          icon={Wallet}
          label={ta('balanceNow')}
          value={<Money value={account.balance} />}
        />
        {hasLimit ? (
          <>
            <KpiStat
              hue="purple"
              icon={Landmark}
              label={ta('col.limit')}
              value={<Money value={account.overdraftLimit as string} />}
            />
            <KpiStat
              hue="green"
              icon={CreditCard}
              label={ta('available')}
              value={<Money value={account.available as string} />}
            />
          </>
        ) : null}
      </KpiGrid>
      <FilterBar
        search={
          // Two dates only: side by side on the first line, no sheet.
          <div className="flex gap-2">
            {dateInput('from', data.from)}
            {dateInput('to', data.to)}
          </div>
        }
      />
      <KpiGrid>
        <KpiStat
          hue="blue"
          icon={Wallet}
          label={t('opening')}
          value={<Money value={data.openingBalance} />}
        />
        <KpiStat
          hue="green"
          icon={ArrowDownLeft}
          label={t('totalIn')}
          value={<Money value={data.totalIn} />}
        />
        <KpiStat
          hue="orange"
          icon={ArrowUpRight}
          label={t('totalOut')}
          value={<Money value={data.totalOut} />}
        />
        <KpiStat
          hue="purple"
          icon={Scale}
          label={t('closing')}
          value={<Money value={data.closingBalance} />}
        />
      </KpiGrid>
      {data.items.length === 0 ? (
        <EmptyState icon={BookOpen} title={t('empty')} />
      ) : (
        <>
          <div
            className={cn(table.wrap, query.isPlaceholderData && 'opacity-60')}
            aria-busy={query.isFetching}
          >
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th scope="col" className={table.th}>
                    {tl('col.date')}
                  </th>
                  <th scope="col" className={table.th}>
                    {tl('col.type')}
                  </th>
                  <th scope="col" className={table.th}>
                    {tl('col.method')}
                  </th>
                  <th scope="col" className={cn(table.th, 'text-right')}>
                    {t('totalIn')}
                  </th>
                  <th scope="col" className={cn(table.th, 'text-right')}>
                    {t('totalOut')}
                  </th>
                  <th scope="col" className={table.th}>
                    {tl('col.note')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} className={table.row}>
                    <td className="px-4 py-3 whitespace-nowrap">{day(item.entryDate)}</td>
                    <td className="px-4 py-3">{tl(`types.${item.type}`)}</td>
                    <td className="px-4 py-3">{item.method ? methodLabel(item.method) : ''}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {item.direction === 'in' ? (
                        <Money value={item.amount} className={flowClass.in} />
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {item.direction === 'out' ? (
                        <Money value={item.amount} className={flowClass.out} />
                      ) : null}
                    </td>
                    <td className="max-w-48 truncate px-4 py-3 text-fg-muted">{item.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
        </>
      )}
      {editing && editable ? (
        <AccountForm
          slug={slug}
          businessId={businessId}
          account={editable}
          channels={list.data?.channels ?? []}
          onClose={() => setEditing(false)}
          onSaved={setNotice}
        />
      ) : null}
    </div>
  );
}
