'use client';

import {
  ArrowRightLeft,
  Banknote,
  Building2,
  CreditCard,
  HandCoins,
  Info,
  Layers,
  PiggyBank,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useEarly } from '@/core/api/early';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { isNegativeMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Skeleton } from '@/core/ui/skeleton';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Figure, Money, PendingFigure, useNameOf } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useFundPosition, useInterBusiness } from './api';
import { FundControlCard } from './fund-control';
import { CapitalTabs, useBusinessDay, useMethodLabel } from './shared';
import type { EarlyFund } from './early';
import type { FundMethodNet, FundPosition } from './types';
import { FigureList, KpiGrid, KpiStat, Panel, SectionSubheader, flowClass } from './ui';

/**
 * The owner's view of one business: what it holds, what the owner has put in, what it owns and
 * owes, and what it has earned and kept. Every figure is jesan-api's (`GET fund/position`) and
 * arrives as a string; nothing is added up in the browser. Needs `capital.view` (owner only).
 */
export function FundOverview({
  slug,
  businessId,
  early: sent,
}: {
  slug: string;
  businessId: string;
  /** What the server already asked for; without it the browser asks for everything. */
  early?: EarlyFund;
}) {
  const early = useEarly(sent);
  const position = useFundPosition(slug, businessId, { early: early?.position });
  // Until this visit's position is here, the settings read with the page are the newest word on
  // whether fund control is on; a position kept from an earlier visit may not be.
  const fundControl =
    early?.settings && !position.isFetchedAfterMount
      ? early.settings.fundControl
      : position.data?.fundControl;
  return (
    <div className="space-y-2">
      <CapitalTabs slug={slug} />
      {position.isError ? (
        <LoadError error={position.error} onRetry={() => void position.refetch()} />
      ) : (
        <div aria-busy={position.isPending} className="space-y-2">
          <FundControlCard
            slug={slug}
            businessId={businessId}
            fundControl={fundControl}
            fundBalance={position.data?.fund.total ?? early?.settings?.fundBalance}
            ready={position.data !== undefined}
          />
          <PositionSections slug={slug} position={position.data} />
        </div>
      )}
      {/* The loans are their own request: they do not wait for the position, nor it for them. */}
      <InterBusinessSection slug={slug} businessId={businessId} early={early?.interBusiness} />
      <ProfitCheckSection slug={slug} businessId={businessId} />
    </div>
  );
}

/** Without `position` yet: the same cards, panels and labels, with the figures pending. */
function PositionSections({
  slug,
  position: p,
}: {
  slug: string;
  position: FundPosition | undefined;
}) {
  const t = useTranslations('dealership.capital.overview');
  const format = useFormat();
  const day = useBusinessDay();
  const loss = p !== undefined && isNegativeMoney(p.retained);
  const overdraft = p?.bankOverdraftDetail;
  const overdraftNote = overdraft
    ? t('liabilities.bankOverdraftNote', {
        limit: format.money(overdraft.limit),
        drawn: format.money(overdraft.drawn),
      })
    : undefined;

  return (
    <>
      <KpiGrid columns="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <KpiStat
          hue="blue"
          icon={Banknote}
          label={t('tiles.fund')}
          value={<Figure value={p?.fund.total} />}
          note={t('tiles.asOf', { date: day(p?.asOf ?? businessToday()) })}
        />
        <KpiStat
          hue="green"
          icon={PiggyBank}
          label={t('tiles.capital')}
          value={<Figure value={p?.capital.net} />}
          // Two lines on the narrow five-card row, whichever font is on screen yet.
          note={<span className="block xl:min-h-8">{t('tiles.capitalNote')}</span>}
        />
        <KpiStat
          hue="purple"
          icon={Scale}
          label={t('tiles.netWorth')}
          value={<Figure value={p?.netWorth} />}
          note={t('tiles.netWorthNote')}
        />
        <KpiStat
          hue="orange"
          icon={TrendingUp}
          label={loss ? t('tiles.lost') : t('tiles.retained')}
          value={<Figure value={p?.retained} />}
          note={t('tiles.retainedNote')}
        />
        <KpiStat
          hue="teal"
          icon={ShieldCheck}
          label={t('tiles.safeToMove')}
          value={<Figure value={p?.safeToMove} />}
          note={t('tiles.safeToMoveNote')}
        />
      </KpiGrid>

      <SourcesOfFunds position={p} />

      <div className="grid gap-2 lg:grid-cols-2">
        <Panel icon={PiggyBank} hue="green" title={t('capital.title')} note={t('capital.note')}>
          <FigureList
            rows={[
              { label: t('capital.invested'), value: <Figure value={p?.capital.invested} /> },
              { label: t('capital.withdrawn'), value: <Figure value={p?.capital.withdrawn} /> },
              {
                label: t('capital.transferredIn'),
                value: <Figure value={p?.capital.transferredIn} />,
              },
              {
                label: t('capital.transferredOut'),
                value: <Figure value={p?.capital.transferredOut} />,
              },
              { label: t('capital.net'), value: <Figure value={p?.capital.net} />, total: true },
            ]}
          />
        </Panel>
        <ByMethod slug={slug} position={p} />
      </div>

      <div className="grid gap-2 lg:grid-cols-2">
        <Panel icon={Scale} hue="blue" title={t('assets.title')}>
          <FigureList
            rows={[
              { label: t('assets.fund'), value: <Figure value={p?.assets.fund} /> },
              {
                label: t('assets.stock'),
                value: <Figure value={p?.assets.stock} />,
                note: p?.stock.costComplete !== false ? undefined : t('assets.stockIncomplete'),
              },
              {
                label: t('assets.customerReceivable'),
                value: <Figure value={p?.assets.customerReceivable} />,
              },
              {
                label: t('assets.supplierAdvance'),
                value: <Figure value={p?.assets.supplierAdvance} />,
              },
              {
                label: t('assets.interBusinessReceivable'),
                value: <Figure value={p?.assets.interBusinessReceivable} />,
              },
              { label: t('assets.total'), value: <Figure value={p?.assets.total} />, total: true },
            ]}
          />
        </Panel>
        <Panel icon={HandCoins} hue="orange" title={t('liabilities.title')}>
          <FigureList
            rows={[
              {
                label: t('liabilities.supplierPayable'),
                value: <Figure value={p?.liabilities.supplierPayable} />,
              },
              {
                label: t('liabilities.customerAdvance'),
                value: <Figure value={p?.liabilities.customerAdvance} />,
              },
              {
                label: t('liabilities.interBusinessPayable'),
                value: <Figure value={p?.liabilities.interBusinessPayable} />,
              },
              {
                label: t('liabilities.bankLoan'),
                value: <Figure value={p?.liabilities.bankLoan} />,
              },
              {
                label: t('liabilities.bankOverdraft'),
                value: <Figure value={p?.liabilities.bankOverdraft} />,
                note: overdraftNote,
              },
              {
                label: t('liabilities.total'),
                value: <Figure value={p?.liabilities.total} />,
                total: true,
              },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}

/**
 * A single answer to "where is every taka in the business coming from?": owner's capital, kept-back
 * earnings (or losses carried), supplier credit (trade credit), customer advances, CC/OD drawn,
 * bank loans, and any debt to the owner's other businesses. Nothing new is computed — each figure
 * is the exact string the API already returned, and the total is `assets.total` because sources of
 * funds equals total assets by accounting identity (Equity + Liabilities = Assets). The usual
 * balance sheet view below still shows the same pieces split as what the business owns vs. owes.
 */
function SourcesOfFunds({ position: p }: { position: FundPosition | undefined }) {
  const t = useTranslations('dealership.capital.overview.sources');
  return (
    <Panel icon={Layers} hue="purple" title={t('title')} note={t('note')}>
      <SectionSubheader>{t('ownSection')}</SectionSubheader>
      <FigureList
        rows={[
          {
            label: t('ownerCapital'),
            value: <Figure value={p?.capital.net} />,
            note: t('ownerCapitalNote'),
          },
          {
            label: t('retained'),
            value: <Figure value={p?.retained} />,
            note: t('retainedNote'),
          },
        ]}
      />
      <SectionSubheader>{t('debtSection')}</SectionSubheader>
      <FigureList
        rows={[
          {
            label: t('supplierCredit'),
            value: <Figure value={p?.liabilities.supplierPayable} />,
            note: t('supplierCreditNote'),
          },
          {
            label: t('customerAdvances'),
            value: <Figure value={p?.liabilities.customerAdvance} />,
            note: t('customerAdvancesNote'),
          },
          {
            label: t('bankOverdraftDrawn'),
            value: <Figure value={p?.liabilities.bankOverdraft} />,
            note: t('bankOverdraftDrawnNote'),
          },
          {
            label: t('bankLoans'),
            value: <Figure value={p?.liabilities.bankLoan} />,
            note: t('bankLoansNote'),
          },
          {
            label: t('interBusinessOwed'),
            value: <Figure value={p?.liabilities.interBusinessPayable} />,
            note: t('interBusinessOwedNote'),
          },
          { label: t('total'), value: <Figure value={p?.assets.total} />, total: true },
        ]}
      />
    </Panel>
  );
}

/** Cash, bank, bKash, Nagad and cheque: what a dealership has unless it adds its own methods. */
const USUAL_METHODS = 5;

function ByMethod({ slug, position: p }: { slug: string; position: FundPosition | undefined }) {
  const t = useTranslations('dealership.capital.overview.byMethod');
  const methodLabel = useMethodLabel();
  const canManage = useCan('capital.manage');
  const isDesktop = useIsDesktop();
  const rows: (FundMethodNet | undefined)[] =
    p?.fund.byMethod ?? Array.from({ length: USUAL_METHODS }, () => undefined);
  return (
    <Panel icon={CreditCard} title={t('title')} note={t('note')}>
      {isDesktop ? (
        <div className="relative overflow-x-auto">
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
              {rows.map((row, index) => (
                <tr
                  key={row?.method ?? index}
                  className="border-b border-[var(--dash-border)] last:border-0"
                >
                  <th scope="row" className="py-2 font-medium">
                    {!row ? (
                      <PendingFigure />
                    ) : row.method === 'unassigned' ? (
                      t('unassigned')
                    ) : (
                      methodLabel(row.method)
                    )}
                  </th>
                  <td className="py-2 pl-3 text-right tabular-nums">
                    <Figure value={row?.in} className={flowClass.in} />
                  </td>
                  <td className="py-2 pl-3 text-right tabular-nums">
                    <Figure value={row?.out} className={flowClass.out} />
                  </td>
                  <td className="py-2 pl-3 text-right font-medium tabular-nums">
                    <Figure value={row?.net} />
                  </td>
                  <td className="py-2 pl-3 text-right font-medium tabular-nums">
                    {row?.method === 'unassigned' ? '—' : <Figure value={row?.available} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <CardList>
          {rows.map((row, index) => (
            <MobileCard
              key={row?.method ?? index}
              className="shadow-none"
              title={
                !row ? (
                  <PendingFigure />
                ) : row.method === 'unassigned' ? (
                  t('unassigned')
                ) : (
                  methodLabel(row.method)
                )
              }
              facts={[
                { label: t('in'), value: <Figure value={row?.in} className={flowClass.in} /> },
                { label: t('out'), value: <Figure value={row?.out} className={flowClass.out} /> },
                { label: t('net'), value: <Figure value={row?.net} /> },
                {
                  label: t('available'),
                  value: row?.method === 'unassigned' ? '—' : <Figure value={row?.available} />,
                  emphasis: true,
                },
              ]}
            />
          ))}
        </CardList>
      )}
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

function InterBusinessSection({
  slug,
  businessId,
  early,
}: {
  slug: string;
  businessId: string;
  early: EarlyFund['interBusiness'] | undefined;
}) {
  const t = useTranslations('dealership.capital.overview.inter');
  const nameOf = useNameOf();
  const query = useInterBusiness(slug, businessId, early);
  const isDesktop = useIsDesktop();

  return (
    <Panel icon={Building2} hue="green" tinted title={t('title')} note={t('note')}>
      {query.isPending ? (
        // One line, as "no loans yet" is; a table of loans is longer, and only grows downwards.
        <p className="text-sm">
          <PendingFigure className="w-56" />
        </p>
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <p className="text-sm text-[var(--dash-fg-muted)]">{t('empty')}</p>
      ) : (
        <>
          {isDesktop ? (
            <div className="relative overflow-x-auto">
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
          ) : (
            <CardList>
              {query.data.items.map((line) => (
                <MobileCard
                  key={line.counterpart.slug}
                  className="shadow-none"
                  title={nameOf(line.counterpart)}
                  badge={
                    <span className="text-xs text-[var(--dash-fg-muted)]">
                      {t(isNegativeMoney(line.net) ? 'weOwe' : 'theyOwe')}
                    </span>
                  }
                  facts={[
                    { label: t('lent'), value: <Money value={line.lent} /> },
                    { label: t('repaidToUs'), value: <Money value={line.repaidToUs} /> },
                    { label: t('borrowed'), value: <Money value={line.borrowed} /> },
                    { label: t('repaidByUs'), value: <Money value={line.repaidByUs} /> },
                    {
                      label: t('net'),
                      value: <Money value={line.net} />,
                      emphasis: true,
                      wide: true,
                    },
                  ]}
                />
              ))}
            </CardList>
          )}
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
  const query = useFundPosition(slug, businessId, {
    check: true,
    enabled: asked && canView,
  });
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
