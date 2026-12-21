'use client';

import {
  Banknote,
  Building2,
  Landmark,
  PiggyBank,
  Scale,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useCan } from '@/core/auth/can';
import { isNegativeMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { Skeleton } from '@/core/ui/skeleton';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { Money, useNameOf } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useFundPosition, useInterBusiness } from './api';
import { FundControlCard } from './fund-control';
import { CapitalTabs, useBusinessDay, useMethodLabel } from './shared';
import type { FundPosition } from './types';

/**
 * The owner's view of one business: what it holds, what the owner has put in, what it owns and
 * owes, and what it has earned and kept. Every figure is jesan-api's (`GET fund/position`) and
 * arrives as a string; nothing is added up in the browser. Needs `capital.view` (owner only).
 */
export function FundOverview({ slug, businessId }: { slug: string; businessId: string }) {
  const position = useFundPosition(slug, businessId);
  return (
    <div className="space-y-4">
      <CapitalTabs slug={slug} />
      <FundControlCard slug={slug} businessId={businessId} />
      {position.isPending ? (
        <OverviewSkeleton />
      ) : position.isError ? (
        <LoadError error={position.error} onRetry={() => void position.refetch()} />
      ) : (
        <PositionSections slug={slug} businessId={businessId} position={position.data} />
      )}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-busy className="space-y-4">
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}

function PositionSections({
  slug,
  businessId,
  position: p,
}: {
  slug: string;
  businessId: string;
  position: FundPosition;
}) {
  const t = useTranslations('dealership.capital.overview');
  const day = useBusinessDay();
  const loss = isNegativeMoney(p.retained);

  return (
    <>
      <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <SummaryTile
          hue="blue"
          icon={<Banknote aria-hidden className="size-3.5" />}
          label={t('tiles.fund')}
          value={<Money value={p.fund.total} />}
          note={t('tiles.asOf', { date: day(p.asOf) })}
          highlighted
        />
        <SummaryTile
          hue="green"
          icon={<PiggyBank aria-hidden className="size-3.5" />}
          label={t('tiles.capital')}
          value={<Money value={p.capital.net} />}
          note={t('tiles.capitalNote')}
        />
        <SummaryTile
          hue="purple"
          icon={<Scale aria-hidden className="size-3.5" />}
          label={t('tiles.netWorth')}
          value={<Money value={p.netWorth} />}
          note={t('tiles.netWorthNote')}
        />
        <SummaryTile
          hue="orange"
          icon={<TrendingUp aria-hidden className="size-3.5" />}
          label={loss ? t('tiles.lost') : t('tiles.retained')}
          value={<Money value={p.retained} />}
          note={t('tiles.retainedNote')}
        />
        <SummaryTile
          hue="blue"
          icon={<Landmark aria-hidden className="size-3.5" />}
          label={t('tiles.safeToMove')}
          value={<Money value={p.safeToMove} />}
          note={t('tiles.safeToMoveNote')}
        />
      </SummaryTileGrid>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section icon={PiggyBank} title={t('capital.title')} note={t('capital.note')}>
          <FigureList
            rows={[
              { label: t('capital.invested'), value: p.capital.invested },
              { label: t('capital.withdrawn'), value: p.capital.withdrawn },
              { label: t('capital.transferredIn'), value: p.capital.transferredIn },
              { label: t('capital.transferredOut'), value: p.capital.transferredOut },
              { label: t('capital.net'), value: p.capital.net, total: true },
            ]}
          />
        </Section>
        <ByMethod slug={slug} position={p} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section icon={Scale} title={t('assets.title')}>
          <FigureList
            rows={[
              { label: t('assets.fund'), value: p.assets.fund },
              {
                label: t('assets.stock'),
                value: p.assets.stock,
                note: p.stock.costComplete ? undefined : t('assets.stockIncomplete'),
              },
              { label: t('assets.customerReceivable'), value: p.assets.customerReceivable },
              { label: t('assets.supplierAdvance'), value: p.assets.supplierAdvance },
              {
                label: t('assets.interBusinessReceivable'),
                value: p.assets.interBusinessReceivable,
              },
              { label: t('assets.total'), value: p.assets.total, total: true },
            ]}
          />
        </Section>
        <Section icon={Scale} title={t('liabilities.title')}>
          <FigureList
            rows={[
              { label: t('liabilities.supplierPayable'), value: p.liabilities.supplierPayable },
              { label: t('liabilities.customerAdvance'), value: p.liabilities.customerAdvance },
              {
                label: t('liabilities.interBusinessPayable'),
                value: p.liabilities.interBusinessPayable,
              },
              { label: t('liabilities.total'), value: p.liabilities.total, total: true },
            ]}
          />
        </Section>
      </div>

      <InterBusinessSection slug={slug} businessId={businessId} />
      <ProfitCheckSection slug={slug} businessId={businessId} />
    </>
  );
}

function Section({
  icon: Icon,
  title,
  note,
  children,
}: {
  icon: LucideIcon;
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="dash-scope space-y-3 rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-4 text-[var(--dash-fg)] shadow-[var(--dash-shadow)]">
      <div>
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Icon aria-hidden className="size-4 text-[var(--dash-blue-accent)]" />
          {title}
        </h2>
        {note ? <p className="mt-1 text-sm text-[var(--dash-fg-muted)]">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

function FigureList({
  rows,
}: {
  rows: { label: string; value: string; total?: boolean; note?: string }[];
}) {
  return (
    <dl className="divide-y divide-[var(--dash-border)] text-sm">
      {rows.map((row) => (
        <div
          key={row.label}
          className={cn(
            'flex items-baseline justify-between gap-4 py-2',
            row.total && 'font-semibold',
          )}
        >
          <dt className="min-w-0">
            {row.label}
            {row.note ? (
              <span className="block text-xs font-normal text-[var(--dash-fg-muted)]">
                {row.note}
              </span>
            ) : null}
          </dt>
          <dd className="shrink-0 tabular-nums">
            <Money value={row.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ByMethod({ slug, position: p }: { slug: string; position: FundPosition }) {
  const t = useTranslations('dealership.capital.overview.byMethod');
  const methodLabel = useMethodLabel();
  const canManage = useCan('capital.manage');
  return (
    <Section icon={Banknote} title={t('title')} note={t('note')}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--dash-border)] text-[var(--dash-fg-muted)]">
            <tr>
              <th scope="col" className="py-2 font-medium">
                {t('method')}
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                {t('in')}
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                {t('out')}
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                {t('net')}
              </th>
              <th scope="col" className="py-2 text-right font-medium">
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
                <td className="py-2 text-right tabular-nums">
                  <Money value={row.in} />
                </td>
                <td className="py-2 text-right tabular-nums">
                  <Money value={row.out} />
                </td>
                <td className="py-2 text-right font-medium tabular-nums">
                  <Money value={row.net} />
                </td>
                <td className="py-2 text-right font-medium tabular-nums">
                  {row.method === 'unassigned' ? '—' : <Money value={row.available} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[var(--dash-fg-muted)]">{t('sameAsCashBook')}</p>
      <p className="text-xs text-[var(--dash-fg-muted)]">{t('availableNote')}</p>
      {canManage ? (
        <Link
          href={`/b/${encodeURIComponent(slug)}/capital/method-transfers/new`}
          prefetch={false}
          className="inline-flex min-h-10 items-center rounded-lg border border-[var(--dash-border)] px-4 text-sm font-medium hover:opacity-80"
        >
          {t('move')}
        </Link>
      ) : null}
    </Section>
  );
}

function InterBusinessSection({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital.overview.inter');
  const nameOf = useNameOf();
  const query = useInterBusiness(slug, businessId);

  return (
    <Section icon={Building2} title={t('title')} note={t('note')}>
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
              <thead className="border-b border-[var(--dash-border)] text-[var(--dash-fg-muted)]">
                <tr>
                  <th scope="col" className="py-2 font-medium">
                    {t('business')}
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    {t('lent')}
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    {t('repaidToUs')}
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    {t('borrowed')}
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    {t('repaidByUs')}
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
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
                    <td className="py-2 text-right tabular-nums">
                      <Money value={line.lent} />
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      <Money value={line.repaidToUs} />
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      <Money value={line.borrowed} />
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      <Money value={line.repaidByUs} />
                    </td>
                    <td className="py-2 text-right font-medium tabular-nums">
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
              { label: t('receivable'), value: query.data.receivable },
              { label: t('payable'), value: query.data.payable },
            ]}
          />
        </>
      )}
    </Section>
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
    <Section icon={Scale} title={t('title')} note={t('note')}>
      {!asked ? (
        <Button variant="secondary" onClick={() => setAsked(true)}>
          {t('run')}
        </Button>
      ) : query.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : check ? (
        <div className="space-y-3">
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
              { label: t('netProfit'), value: check.netProfit },
              { label: t('manualNet'), value: check.manualNet },
              { label: t('customerOpening'), value: check.customerOpeningBalances },
              { label: t('supplierOpening'), value: check.supplierOpeningBalances },
              { label: t('openingMonthsCredit'), value: check.openingMonthsCreditSales },
              { label: t('expectedRetained'), value: check.expectedRetained, total: true },
              { label: t('retained'), value: check.retained },
              { label: t('difference'), value: check.difference, total: true },
            ]}
          />
          {check.balanced ? null : <p className="text-sm">{t('differenceHelp')}</p>}
        </div>
      ) : null}
    </Section>
  );
}
