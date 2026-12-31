'use client';

import { HandCoins, Package, Target, Truck, Users } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { compareMoney } from '@/core/lib/money';
import { Avatar } from '@/core/ui/avatar';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { table } from '@/core/ui/list';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { KpiGrid, KpiStat } from '../../capital/ui';
import { useCustomers, useMySrMonth, useSrMonth } from '../api';
import { CustomerTotals } from '../customers/customer-totals';
import { Balance, Money, PendingFigure, useNameOf } from '../shared/display';
import { ListSkeleton, LoadError, Notice } from '../shared/states';
import type { Customer, SrMonth, SrUnitProgress } from '../types';
import { Achieved, MonthField, SetTargetDialog, useMonthParam } from './sr-targets-panel';
import { Progress, useUnitNames } from './unit-targets';

type MonthData = SrMonth & { month: string };

/**
 * One salesman at a glance: who they are and the month on screen, their targets against what they
 * achieved, their customers added up (due, credit limits, who is over one), and those customers
 * with the biggest due first, so whoever reads it knows whom to visit. `userId` is a manager
 * looking at a salesman (`sr.performance.view`); without it, the salesman looks at themself. Every
 * figure is jesan-api's.
 */
export function SalesmanView({
  slug,
  businessId,
  userId,
}: {
  slug: string;
  businessId: string;
  userId?: string;
}) {
  const t = useTranslations('dealership.salesman');
  const format = useFormat();
  const canSet = useCan('sr.target.manage');
  const { month, setMonth } = useMonthParam();
  // One of the two runs: a manager reads a salesman's month, a salesman their own.
  const theirs = useSrMonthOf(slug, businessId, userId, month);
  const [setting, setSetting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const data = theirs.data;
  const unitInfo = useUnitNames(slug, businessId);
  // Every unit with a target or a delivery; with neither, the business's main unit at zero.
  const unitLines: SrUnitProgress[] = data
    ? data.units.length > 0
      ? data.units
      : [
          {
            unitKey: unitInfo.defaultUnitKey ?? unitInfo.units[0]?.key ?? '',
            target: null,
            delivered: '0',
            progress: null,
          },
        ].filter((line) => line.unitKey)
    : [];
  const statCount = unitLines.length + 3;
  const shownMonth = month ?? data?.month ?? '';
  const monthName = data
    ? format.date(`${data.month}-01T00:00:00+06:00`, { month: 'long', year: 'numeric' })
    : '';

  if (theirs.isError)
    return <LoadError error={theirs.error} onRetry={() => void theirs.refetch()} />;

  return (
    <div className="space-y-2">
      <Card className="flex flex-wrap items-center gap-2">
        {data ? (
          <Avatar name={data.user.name} size="md" />
        ) : (
          <span aria-hidden className="size-10 rounded-full bg-border" />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold">
            {data ? userId ? data.user.name : t('myTitle') : <PendingFigure />}
          </h2>
          <p className="text-sm text-fg-muted">
            {data ? t('subtitle', { month: monthName }) : <PendingFigure />}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-1.5">
          <MonthField id="salesman-month" value={shownMonth} onChange={setMonth} />
          {userId && canSet && data ? (
            <Button
              variant="secondary"
              onClick={() => {
                setNotice(null);
                setSetting(true);
              }}
            >
              <Target aria-hidden className="size-4" />
              {data.target ? t('changeTarget') : t('setTarget')}
            </Button>
          ) : null}
        </div>
      </Card>
      <Notice>{notice}</Notice>

      <section aria-label={t('monthTitle')}>
        <KpiGrid
          columns={cn(
            'grid-cols-1 sm:grid-cols-2',
            statCount >= 4 ? 'xl:grid-cols-4' : 'lg:grid-cols-3',
          )}
        >
          {/* The main target: how much was delivered in each unit (bags, tons). */}
          {data
            ? unitLines.map((line) => {
                const unit = unitInfo.nameOf(line.unitKey);
                return (
                  <KpiStat
                    key={line.unitKey}
                    hue="orange"
                    icon={Package}
                    label={t('unitDelivered', { unit })}
                    value={
                      <span className="tabular-nums">
                        {format.quantity(line.delivered)}
                        {line.target !== null ? (
                          <span className="text-base font-medium text-fg-muted">
                            {' / '}
                            {format.quantity(line.target)}
                          </span>
                        ) : null}
                      </span>
                    }
                    note={
                      line.target !== null ? (
                        <Progress
                          value={line.progress}
                          label={t('unitProgress', { name: data.user.name, unit })}
                        />
                      ) : (
                        t('noUnitTarget', { unit })
                      )
                    }
                  />
                );
              })
            : null}
          <KpiStat
            hue="green"
            icon={Truck}
            label={t('takaSales')}
            value={
              data ? (
                <Achieved card amount={data.salesAmount} target={data.target?.salesTarget} />
              ) : (
                <PendingFigure />
              )
            }
            note={
              data ? (
                data.salesProgress !== null ? (
                  <Progress
                    value={data.salesProgress}
                    label={t('salesProgress', { name: data.user.name })}
                  />
                ) : (
                  t(data.target ? 'noTakaTarget' : 'noTarget')
                )
              ) : undefined
            }
          />
          <KpiStat
            hue="blue"
            icon={HandCoins}
            label={t('collection')}
            value={
              data ? (
                <Achieved
                  card
                  amount={data.collectionAmount}
                  target={data.target?.collectionTarget}
                />
              ) : (
                <PendingFigure />
              )
            }
            note={
              data ? (
                data.collectionProgress !== null ? (
                  <Progress
                    value={data.collectionProgress}
                    label={t('collectionProgress', { name: data.user.name })}
                  />
                ) : (
                  t(data.target ? 'noTakaTarget' : 'noTarget')
                )
              ) : undefined
            }
          />
          <KpiStat
            hue="purple"
            icon={Users}
            label={userId ? t('theirCustomers') : t('customers')}
            value={
              data ? (
                <span className="tabular-nums">{format.number(data.customerCount)}</span>
              ) : (
                <PendingFigure />
              )
            }
            note={t('customersNote')}
          />
        </KpiGrid>
        {data?.target?.note ? (
          <p className="mt-1.5 text-sm text-fg-muted">
            {t('targetNote')}: {data.target.note}
          </p>
        ) : null}
      </section>

      <CustomerTotals
        slug={slug}
        businessId={businessId}
        filters={userId ? { srId: userId } : {}}
        withCount={false}
      />

      <BiggestDue slug={slug} businessId={businessId} userId={userId} />

      {setting && data ? (
        <SetTargetDialog
          slug={slug}
          businessId={businessId}
          row={data}
          month={data.month}
          onClose={() => setSetting(false)}
          onSaved={setNotice}
        />
      ) : null}
    </div>
  );
}

/** A manager reads one salesman's month; a salesman (no `userId`) their own. */
function useSrMonthOf(
  slug: string,
  businessId: string,
  userId: string | undefined,
  month?: string,
) {
  // Both hooks are always called (rules of hooks); the one not wanted is turned off.
  const theirs = useSrMonth(slug, businessId, userId ?? '', month, Boolean(userId));
  const mine = useMySrMonth(slug, businessId, month, !userId);
  return (userId ? theirs : mine) as typeof theirs & { data?: MonthData };
}

/**
 * The salesman's customers, biggest due first (`sort=balance`), 10 a page with `?page=`. A
 * salesman's own list is their areas through the API's scope; a manager's is `srId`.
 */
function BiggestDue({
  slug,
  businessId,
  userId,
}: {
  slug: string;
  businessId: string;
  userId?: string;
}) {
  const t = useTranslations('dealership.salesman');
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const canSeeDue = useCan('customer.due.view');
  const search = useSearchParams();
  const page = parsePageParam(search.get('page'));
  const query = useCustomers(slug, businessId, {
    ...(userId ? { srId: userId } : {}),
    // Without due access the API refuses the due order; the list is then by area.
    ...(canSeeDue ? { sort: 'balance' as const } : {}),
    page,
  });
  const items = query.data?.items ?? [];
  const href = (c: Customer) => `/b/${encodeURIComponent(slug)}/customers/${c.id}`;
  const showDue = items.some((c) => c.currentBalance !== undefined);
  const allHref = userId
    ? `/b/${encodeURIComponent(slug)}/customers?sr=${encodeURIComponent(userId)}`
    : `/b/${encodeURIComponent(slug)}/customers`;

  return (
    <section aria-labelledby="salesman-customers" className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-1.5">
        <h2 id="salesman-customers" className="text-base font-semibold">
          {canSeeDue ? t('biggestDueTitle') : t('customersTitle')}
        </h2>
        <Link
          href={allHref}
          prefetch={false}
          className="inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline"
        >
          {t('allCustomers')}
        </Link>
      </div>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={Users} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.head}>
                    <tr>
                      <th scope="col" className={table.th}>
                        {t('customer')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('area')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('phone')}
                      </th>
                      {showDue ? (
                        <>
                          <th scope="col" className={cn(table.th, 'text-right')}>
                            {t('due')}
                          </th>
                          <th scope="col" className={cn(table.th, 'text-right')}>
                            {t('creditLimit')}
                          </th>
                        </>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((c) => (
                      <tr key={c.id} className={table.row}>
                        <th scope="row" className={cn(table.td, 'font-medium')}>
                          <Link href={href(c)} prefetch={false} className="hover:underline">
                            {nameOf(c)}
                          </Link>
                          <span className="block text-xs font-normal text-fg-muted">{c.code}</span>
                        </th>
                        <td className={table.td}>{c.area ? nameOf(c.area) : '—'}</td>
                        <td className={cn(table.td, 'whitespace-nowrap tabular-nums')}>
                          {c.phone}
                        </td>
                        {showDue ? (
                          <>
                            <td className={cn(table.td, 'text-right font-semibold')}>
                              {c.currentBalance !== undefined ? (
                                <Balance value={c.currentBalance} />
                              ) : null}
                              <OverLimit customer={c} />
                            </td>
                            <td className={cn(table.td, 'text-right')}>
                              {c.creditLimit ? <Money value={c.creditLimit} /> : t('noLimit')}
                            </td>
                          </>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((c) => (
                  <li key={c.id} className="rounded-card border border-border bg-surface p-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={href(c)}
                          prefetch={false}
                          className="block truncate font-medium hover:underline"
                        >
                          {nameOf(c)}
                        </Link>
                        <span className="block text-xs text-fg-muted">
                          {c.area ? nameOf(c.area) : '—'} · {c.phone}
                        </span>
                      </div>
                      {c.currentBalance !== undefined ? (
                        <span className="text-right font-semibold">
                          <Balance value={c.currentBalance} />
                          <OverLimit customer={c} />
                        </span>
                      ) : null}
                    </div>
                    {c.currentBalance !== undefined ? (
                      <span className="mt-1 block text-xs text-fg-muted">
                        {t('creditLimit')}:{' '}
                        {c.creditLimit ? <Money value={c.creditLimit} /> : t('noLimit')}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </section>
  );
}

/** "Over the limit" under the due, when the balance passes the customer's own limit. */
function OverLimit({ customer }: { customer: Customer }) {
  const t = useTranslations('dealership.salesman');
  if (!customer.currentBalance || !customer.creditLimit) return null;
  // A signal only (exact, BigInt); the API's limits are what block a sale.
  if (compareMoney(customer.currentBalance, customer.creditLimit) !== 1) return null;
  return <span className="mt-0.5 block text-xs font-medium text-danger">{t('overLimit')}</span>;
}
