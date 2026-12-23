'use client';

import {
  CircleAlert,
  CircleCheck,
  CreditCard,
  Layers,
  Landmark,
  Printer,
  Scale,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useMemo } from 'react';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { Skeleton } from '@/core/ui/skeleton';
import { inputClass } from '@/core/ui/text-field';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { fiscalYearLabel, fiscalYearOf } from '../fiscal-period';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useBusinessDay, useSetFilters } from '../capital/shared';
import { useLocale } from 'next-intl';
import type { Locale } from '@/core/i18n/config';
import { useBalanceSheet } from './api';
import { PERIOD_VIEWS, anchorDate, periodOf, type PeriodView } from './period';
import { Change, StatementTable, type StatementRow } from './statement';
import { Transactions } from './transactions';
import type { BalanceSheet, BalanceSnapshot } from './types';

/** How many fiscal years back the yearly picker offers. */
const YEARS_BACK = 6;

/** Paper is white: a dark theme would print light text on it, so printing uses the light one. */
function useLightPrinting() {
  useEffect(() => {
    let previous: string | null = null;
    const root = document.documentElement;
    const before = () => {
      previous = root.getAttribute('data-theme');
      root.setAttribute('data-theme', 'light');
    };
    const after = () => {
      if (previous) root.setAttribute('data-theme', previous);
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
}

function PeriodPicker({ view, date, today }: { view: PeriodView; date: string; today: string }) {
  const t = useTranslations('dealership.balanceSheet');
  const locale = useLocale() as Locale;
  const setFilters = useSetFilters();
  const id = useId();
  const choose = (value: string | undefined) =>
    setFilters({ date: value, inPage: undefined, outPage: undefined });
  const current = fiscalYearOf(today);
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {t(`pick.${view}`)}
      </label>
      {view === 'daily' ? (
        <input
          id={id}
          type="date"
          value={date}
          max={today}
          onChange={(e) => choose(e.target.value || undefined)}
          className={inputClass}
        />
      ) : view === 'monthly' ? (
        <input
          id={id}
          type="month"
          value={date.slice(0, 7)}
          max={today.slice(0, 7)}
          onChange={(e) =>
            choose(
              !e.target.value || e.target.value === today.slice(0, 7)
                ? undefined
                : `${e.target.value}-01`,
            )
          }
          className={inputClass}
        />
      ) : (
        <select
          id={id}
          value={fiscalYearOf(date)}
          onChange={(e) => {
            const year = Number(e.target.value);
            choose(year === current ? undefined : `${year + 1}-06-30`);
          }}
          className={inputClass}
        >
          {Array.from({ length: YEARS_BACK }, (_, index) => current - index).map((year) => (
            <option key={year} value={year}>
              {fiscalYearLabel(year, locale)}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

/**
 * The balance sheet of one business at the end of a day, month or fiscal year, set against the
 * one before, with the records of that period below. Every figure and every difference is
 * jesan-api's (`GET balance-sheet`); nothing is added up here. Owner only (`capital.view`).
 */
export function BalanceSheetView({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.balanceSheet');
  const day = useBusinessDay();
  const params = useSearchParams();
  const setFilters = useSetFilters();
  const today = useMemo(() => businessToday(), []);
  const view = PERIOD_VIEWS.find((v) => v === params.get('view')) ?? 'monthly';
  const date = anchorDate(params.get('date'), today);
  const compare = params.get('compare') !== '0';
  const period = periodOf(view, date, today);
  const query = useBalanceSheet(
    slug,
    businessId,
    period.to,
    compare ? period.compareDate : undefined,
  );
  useLightPrinting();

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div
          role="group"
          aria-label={t('views.label')}
          className="inline-flex rounded-full border border-border bg-surface p-1 print:hidden"
        >
          {PERIOD_VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() =>
                setFilters({
                  view: v === 'monthly' ? undefined : v,
                  inPage: undefined,
                  outPage: undefined,
                })
              }
              className={cn(
                'min-h-10 rounded-full px-5 text-sm font-medium',
                view === v ? 'bg-primary text-primary-fg' : 'text-fg-muted hover:text-fg',
              )}
            >
              {t(`views.${v}`)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {query.data ? <BalanceBadge check={query.data.current.check} /> : null}
          <div className="contents print:hidden">
            <PeriodPicker view={view} date={date} today={today} />
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium">
              <input
                type="checkbox"
                role="switch"
                checked={compare}
                onChange={(e) => setFilters({ compare: e.target.checked ? undefined : '0' })}
                className="relative h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full border border-border bg-surface-muted transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-full after:bg-fg-muted after:transition-transform checked:border-primary checked:bg-primary checked:after:translate-x-4 checked:after:bg-primary-fg"
              />
              {t('compare')}
            </label>
            <Link
              href={`/b/${encodeURIComponent(slug)}/balance-sheet/loans`}
              prefetch={false}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium hover:bg-surface-muted"
            >
              <Landmark aria-hidden className="size-4" />
              {t('loansLink')}
            </Link>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer aria-hidden className="size-4" />
              {t('print')}
            </Button>
          </div>
        </div>
      </div>
      <p className="text-sm font-medium text-fg-muted">{t('asOf', { date: day(period.to) })}</p>

      {query.isPending ? (
        <div aria-busy className="space-y-1.5">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className={cn('space-y-1.5', query.isPlaceholderData && 'opacity-60')}>
          <Sheet data={query.data} />
          <Transactions slug={slug} businessId={businessId} period={period} />
        </div>
      )}
    </div>
  );
}

/** Whether the two sides agree, as jesan-api checked them; shown beside the filters. */
function BalanceBadge({ check }: { check: BalanceSnapshot['check'] }) {
  const t = useTranslations('dealership.balanceSheet');
  const format = useFormat();
  return (
    <p
      role="status"
      className={cn(
        'dash-scope inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-semibold text-[var(--dash-fg)]',
        check.balanced
          ? 'border-[var(--dash-green-card-border)] bg-[var(--dash-green-card-bg)]'
          : 'border-[var(--dash-orange-card-border)] bg-[var(--dash-orange-card-bg)]',
      )}
    >
      {check.balanced ? (
        <CircleCheck aria-hidden className="size-4 text-[var(--dash-success)]" />
      ) : (
        <CircleAlert aria-hidden className="size-4 text-[var(--dash-warning)]" />
      )}
      {check.balanced ? t('balanced') : t('difference', { amount: format.money(check.difference) })}
    </p>
  );
}

function Sheet({ data }: { data: BalanceSheet }) {
  const t = useTranslations('dealership.balanceSheet');
  const day = useBusinessDay();
  const { current, previous, change } = data;

  const row = <K extends string>(
    key: K,
    label: string,
    now: Record<K, string>,
    then: Record<K, string> | undefined,
    moved: Record<K, string> | undefined,
  ): StatementRow => ({
    key,
    label,
    current: now[key],
    previous: then?.[key],
    change: moved?.[key],
  });
  const asset = (key: keyof typeof current.assets) =>
    row(key, t(`assets.${key}`), current.assets, previous?.assets, change?.assets);
  const liability = (key: keyof typeof current.liabilities) =>
    row(
      key,
      t(`liabilities.${key}`),
      current.liabilities,
      previous?.liabilities,
      change?.liabilities,
    );
  const equity = (key: keyof typeof current.equity) =>
    row(key, t(`equity.${key}`), current.equity, previous?.equity, change?.equity);

  const tile = (now: string, then: string | undefined, moved: string | undefined) => ({
    value: <Money value={now} />,
    note:
      then !== undefined && moved !== undefined ? (
        <span className="flex flex-wrap gap-x-2">
          <span>
            {t('prev')}: <Money value={then} />
          </span>
          <Change value={moved} />
        </span>
      ) : undefined,
  });

  return (
    <>
      <SummaryTileGrid className="sm:grid-cols-2 xl:grid-cols-4">
        <SummaryTile
          hue="blue"
          highlighted
          icon={<Scale aria-hidden className="size-3.5" />}
          label={t('tiles.assets')}
          {...tile(current.assets.total, previous?.assets.total, change?.assets.total)}
        />
        <SummaryTile
          hue="pink"
          highlighted
          icon={<CreditCard aria-hidden className="size-3.5" />}
          label={t('tiles.liabilities')}
          {...tile(
            current.liabilities.total,
            previous?.liabilities.total,
            change?.liabilities.total,
          )}
        />
        <SummaryTile
          hue="green"
          highlighted
          icon={<TrendingUp aria-hidden className="size-3.5" />}
          label={t('tiles.equity')}
          {...tile(current.equity.total, previous?.equity.total, change?.equity.total)}
        />
        <SummaryTile
          hue="purple"
          highlighted
          icon={<Trophy aria-hidden className="size-3.5" />}
          label={t('tiles.profit')}
          {...tile(current.equity.retained, previous?.equity.retained, change?.equity.retained)}
        />
      </SummaryTileGrid>

      {current.check.balanced ? null : (
        <p className="text-sm text-fg-muted">{t('differenceNote')}</p>
      )}

      <div className="grid gap-1.5 xl:grid-cols-2">
        <StatementTable
          icon={Layers}
          title={t('assets.title')}
          compare={previous !== null}
          rows={(
            [
              'cash',
              'bankMobile',
              'stock',
              'customerReceivable',
              'supplierAdvance',
              'interBusinessReceivable',
            ] as const
          ).map(asset)}
          total={asset('total')}
          note={current.costComplete ? undefined : t('costIncomplete')}
        />
        <StatementTable
          icon={CreditCard}
          title={t('liabilities.title')}
          compare={previous !== null}
          rows={[
            ...(
              ['supplierPayable', 'customerAdvance', 'interBusinessPayable', 'bankLoan'] as const
            ).map(liability),
            equity('capital'),
            equity('retained'),
          ]}
          total={{
            key: 'total',
            label: t('liabilities.total'),
            current: current.liabilitiesAndEquity,
            previous: previous?.liabilitiesAndEquity,
            change: change?.liabilitiesAndEquity,
          }}
          note={previous ? t('comparedWith', { date: day(previous.date) }) : undefined}
        />
      </div>
    </>
  );
}
