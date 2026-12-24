'use client';

import {
  ArrowRightLeft,
  Banknote,
  Building2,
  CreditCard,
  HandCoins,
  Info,
  PiggyBank,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { isNegativeMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { Skeleton } from '@/core/ui/skeleton';
import { Money, useNameOf } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useFundPosition, useInterBusiness } from './api';
import { FundControlCard } from './fund-control';
import { CapitalTabs, useBusinessDay, useMethodLabel } from './shared';
import type { FundPosition } from './types';
import { FigureList, KpiGrid, KpiStat, Panel, flowClass } from './ui';

/**
 * The owner's view of one business: what it holds, what the owner has put in, what it owns and
 * owes, and what it has earned and kept. Every figure is jesan-api's (`GET fund/position`) and
 * arrives as a string; nothing is added up in the browser. Needs `capital.view` (owner only).
 */
export function FundOverview({ slug, businessId }: { slug: string; businessId: string }) {
  const position = useFundPosition(slug, businessId);
  return (
    <div className="space-y-2">
      <CapitalTabs slug={slug} />
      {position.isPending ? (
        <OverviewSkeleton />
      ) : position.isError ? (
        <LoadError error={position.error} onRetry={() => void position.refetch()} />
      ) : (
        <>
          <FundControlCard
            slug={slug}
            businessId={businessId}
            fundControl={position.data.fundControl}
            fundBalance={position.data.fund.total}
          />
          <PositionSections slug={slug} position={position.data} />
        </>
      )}
      {/* The loans are their own request: they do not wait for the position, nor it for them. */}
      <InterBusinessSection slug={slug} businessId={businessId} />
      <ProfitCheckSection slug={slug} businessId={businessId} />
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-busy className="space-y-2">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

function PositionSections({ slug, position: p }: { slug: string; position: FundPosition }) {
  const t = useTranslations('dealership.capital.overview');
  const day = useBusinessDay();
  const loss = isNegativeMoney(p.retained);

  return (
    <>
      <KpiGrid columns="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiStat
          hue="blue"
          icon={Banknote}
          label={t('tiles.fund')}
          value={<Money value={p.fund.total} />}
          note={t('tiles.asOf', { date: day(p.asOf) })}
        />
        <KpiStat
          hue="green"
          icon={PiggyBank}
          label={t('tiles.capital')}
          value={<Money value={p.capital.net} />}
          note={t('tiles.capitalNote')}
        />
        <KpiStat
          hue="purple"
          icon={Scale}
          label={t('tiles.netWorth')}
          value={<Money value={p.netWorth} />}
          note={t('tiles.netWorthNote')}
        />
        <KpiStat
          hue="orange"
          icon={TrendingUp}
          label={loss ? t('tiles.lost') : t('tiles.retained')}
          value={<Money value={p.retained} />}
          note={t('tiles.retainedNote')}
        />
        <KpiStat
          hue="teal"
          icon={ShieldCheck}
          label={t('tiles.safeToMove')}
          value={<Money value={p.safeToMove} />}
          note={t('tiles.safeToMoveNote')}
        />
      </KpiGrid>

      <div className="grid gap-2 lg:grid-cols-2">
        <Panel icon={PiggyBank} hue="green" title={t('capital.title')} note={t('capital.note')}>
          <FigureList
            rows={[
              { label: t('capital.invested'), value: <Money value={p.capital.invested} /> },
              { label: t('capital.withdrawn'), value: <Money value={p.capital.withdrawn} /> },
              {
                label: t('capital.transferredIn'),
                value: <Money value={p.capital.transferredIn} />,
              },
              {
                label: t('capital.transferredOut'),
                value: <Money value={p.capital.transferredOut} />,
              },
              { label: t('capital.net'), value: <Money value={p.capital.net} />, total: true },
            ]}
          />
        </Panel>
        <ByMethod slug={slug} position={p} />
      </div>

      <div className="grid gap-2 lg:grid-cols-2">
        <Panel icon={Scale} hue="blue" title={t('assets.title')}>
          <FigureList
            rows={[
              { label: t('assets.fund'), value: <Money value={p.assets.fund} /> },
              {
                label: t('assets.stock'),
                value: <Money value={p.assets.stock} />,
                note: p.stock.costComplete ? undefined : t('assets.stockIncomplete'),
              },
              {
                label: t('assets.customerReceivable'),
                value: <Money value={p.assets.customerReceivable} />,
              },
              {
                label: t('assets.supplierAdvance'),
                value: <Money value={p.assets.supplierAdvance} />,
              },
              {
                label: t('assets.interBusinessReceivable'),
                value: <Money value={p.assets.interBusinessReceivable} />,
              },
              { label: t('assets.total'), value: <Money value={p.assets.total} />, total: true },
            ]}
          />
        </Panel>
        <Panel icon={HandCoins} hue="orange" title={t('liabilities.title')}>
          <FigureList
            rows={[
              {
                label: t('liabilities.supplierPayable'),
                value: <Money value={p.liabilities.supplierPayable} />,
              },
              {
                label: t('liabilities.customerAdvance'),
                value: <Money value={p.liabilities.customerAdvance} />,
              },
              {
                label: t('liabilities.interBusinessPayable'),
                value: <Money value={p.liabilities.interBusinessPayable} />,
              },
              {
                label: t('liabilities.bankLoan'),
                value: <Money value={p.liabilities.bankLoan} />,
              },
              {
                label: t('liabilities.total'),
                value: <Money value={p.liabilities.total} />,
                total: true,
              },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}

function ByMethod({ slug, position: p }: { slug: string; position: FundPosition }) {
  const t = useTranslations('dealership.capital.overview.byMethod');
  const methodLabel = useMethodLabel();
  const canManage = useCan('capital.manage');
  return (
    <Panel icon={CreditCard} title={t('title')} note={t('note')}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--dash-border)] bg-tint-sky text-fg">
            <tr>
              <th scope="col" className="py-2 font-medium">
                {t('method')}
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                {t('in')}
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                {t('out')}
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                {t('net')}
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                {t('available')}
              </th>
            </tr>
          </thead>
          <tbody>
            {p.fund.byMethod.map((row) => (
              <tr key={row.method} className="border-b border-[var(--dash-border)] last:border-0">
                <th scope="row" className="py-2 font-medium">
                  {row.method === 'unassigned' ? t('unassigned') : methodLabel(row.method)}
                </th>
                <td className="py-2 pl-3 text-right tabular-nums">
                  <Money value={row.in} className={flowClass.in} />
                </td>
                <td className="py-2 pl-3 text-right tabular-nums">
                  <Money value={row.out} className={flowClass.out} />
                </td>
                <td className="py-2 pl-3 text-right font-medium tabular-nums">
                  <Money value={row.net} />
                </td>
                <td className="py-2 pl-3 text-right font-medium tabular-nums">
                  {row.method === 'unassigned' ? '—' : <Money value={row.available} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex items-start gap-2 rounded-lg bg-[var(--dash-blue-card-bg)] px-3 py-2 text-xs font-medium">
        <Info aria-hidden className="size-4 shrink-0 text-[var(--dash-blue-accent)]" />
        {t('sameAsCashBook')}
      </p>
      <p className="text-xs text-[var(--dash-fg-muted)]">{t('availableNote')}</p>
      {canManage ? (
        <Link
          href={`/b/${encodeURIComponent(slug)}/capital/method-transfers/new`}
          prefetch={false}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--dash-border)] px-4 text-sm font-medium hover:opacity-80"
        >
          <ArrowRightLeft aria-hidden className="size-4" />
          {t('move')}
        </Link>
      ) : null}
    </Panel>
  );
}

function InterBusinessSection({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital.overview.inter');
  const nameOf = useNameOf();
  const query = useInterBusiness(slug, businessId);

  return (
    <Panel icon={Building2} hue="green" tinted title={t('title')} note={t('note')}>
      {query.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <p className="text-sm text-[var(--dash-fg-muted)]">{t('empty')}</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--dash-border)] bg-tint-sky text-fg">
                <tr>
                  <th scope="col" className="py-2 font-medium">
                    {t('business')}
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    {t('lent')}
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    {t('repaidToUs')}
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    {t('borrowed')}
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    {t('repaidByUs')}
                  </th>
                  <th scope="col" className="py-2 pl-3 text-right font-medium">
                    {t('net')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {query.data.items.map((line) => (
                  <tr
                    key={line.counterpart.slug}
                    className="border-b border-[var(--dash-border)] last:border-0"
                  >
                    <th scope="row" className="py-2 font-medium">
                      {nameOf(line.counterpart)}
                    </th>
                    <td className="py-2 pl-3 text-right tabular-nums">
                      <Money value={line.lent} />
                    </td>
                    <td className="py-2 pl-3 text-right tabular-nums">
                      <Money value={line.repaidToUs} />
                    </td>
                    <td className="py-2 pl-3 text-right tabular-nums">
                      <Money value={line.borrowed} />
                    </td>
                    <td className="py-2 pl-3 text-right tabular-nums">
                      <Money value={line.repaidByUs} />
                    </td>
                    <td className="py-2 pl-3 text-right font-medium tabular-nums">
                      <Money value={line.net} />
                      <span className="block text-xs font-normal text-[var(--dash-fg-muted)]">
                        {t(isNegativeMoney(line.net) ? 'weOwe' : 'theyOwe')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <FigureList
            rows={[
              { label: t('receivable'), value: <Money value={query.data.receivable} /> },
              { label: t('payable'), value: <Money value={query.data.payable} /> },
            ]}
          />
        </>
      )}
    </Panel>
  );
}

/**
 * The cross-check between what the business kept (`retained`) and what the reports say it
 * earned. It is the slow part of the position, so it runs when the owner asks, and a difference
 * is shown as it is, never hidden.
 */
function ProfitCheckSection({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital.overview.check');
  const canView = useCan('capital.view');
  const [asked, setAsked] = useState(false);
  const query = useFundPosition(slug, businessId, true, asked && canView);
  const check = query.data?.profitCheck ?? null;

  return (
    <Panel icon={TrendingUp} hue="purple" tinted title={t('title')} note={t('note')}>
      {!asked ? (
        <Button variant="secondary" onClick={() => setAsked(true)}>
          {t('run')}
        </Button>
      ) : query.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : check ? (
        <div className="space-y-1.5">
          <p
            role="status"
            className={cn(
              'text-sm font-semibold',
              check.balanced ? 'text-[var(--dash-green-accent)]' : 'text-danger',
            )}
          >
            {check.balanced ? t('balanced') : t('notBalanced')}
          </p>
          <FigureList
            rows={[
              { label: t('netProfit'), value: <Money value={check.netProfit} /> },
              { label: t('manualNet'), value: <Money value={check.manualNet} /> },
              {
                label: t('customerOpening'),
                value: <Money value={check.customerOpeningBalances} />,
              },
              {
                label: t('supplierOpening'),
                value: <Money value={check.supplierOpeningBalances} />,
              },
              {
                label: t('openingMonthsCredit'),
                value: <Money value={check.openingMonthsCreditSales} />,
              },
              {
                label: t('expectedRetained'),
                value: <Money value={check.expectedRetained} />,
                total: true,
              },
              { label: t('retained'), value: <Money value={check.retained} /> },
              { label: t('difference'), value: <Money value={check.difference} />, total: true },
            ]}
          />
          {check.balanced ? null : <p className="text-sm">{t('differenceHelp')}</p>}
        </div>
      ) : null}
    </Panel>
  );
}
