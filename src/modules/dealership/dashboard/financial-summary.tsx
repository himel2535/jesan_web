'use client';

import { useTranslations } from 'next-intl';
import { LayoutGrid, TrendingUp, Wallet } from 'lucide-react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { useDashboardFinanceSummary } from './api';
import { changePercent, monthYearPeriods } from './periods';
import { MonthFilter, useMonthFilter } from './month-filter';

const DOT: Record<string, string> = {
  sales: 'bg-[var(--dash-chart-collection)]',
  collection: 'bg-[var(--dash-chart-sales)]',
  due: 'bg-[var(--dash-due-dot,var(--dash-orange-accent))]',
  cogs: 'bg-[var(--dash-chart-purchase)]',
  expense: 'bg-[var(--dash-expense-dot,var(--dash-danger))]',
  commission: 'bg-[var(--dash-commission-dot,var(--dash-purple-accent))]',
};

/**
 * The reference's Financial Summary: the figures that make up the month on the
 * left, the net profit beside them.
 *
 * Only four of these rows are part of the profit — sales, the cost of what was
 * sold, expenses and commission received — and they add up to the figure shown.
 * Collection and customer due are money moving and money owed; they are listed
 * because the reference lists them, but they are kept below a divider and
 * carry no sign, so they can never be mistaken for part of the sum.
 *
 * Beside the net profit card sits net cash flow for the same window — the
 * very figure the Accounts page shows. The two are meant to differ (selling
 * on credit and stock in the warehouse are the usual reasons); giving cash
 * flow its own pastel tone, matched to the profit card's, keeps the pair
 * reading as companions rather than as a contradiction of each other.
 */
export function FinancialSummary({
  slug,
  businessId,
  today,
}: {
  slug: string;
  businessId: string;
  today: string;
}) {
  const t = useTranslations('dealership.dashboard');
  const format = useFormat();
  const canCommission = useCan('commission.view');
  // Profit figures follow the permission, not the arrival of the data, so the block is in place
  // from the first paint (as dashes) instead of pushing everything below it down later.
  const canProfit = useCan('profit.view');
  const filter = useMonthFilter(today);
  const periods = monthYearPeriods(today, filter.selection);
  const current = useDashboardFinanceSummary(slug, businessId, periods.current);
  const previous = useDashboardFinanceSummary(
    slug,
    businessId,
    periods.previous ?? periods.current,
  );

  const data = current.data;
  const hasProfit = data?.netProfit !== undefined;
  // Some delivered bags have no known purchase price, so the cost of sales — and with it both
  // profit figures — is understated by an unknown amount. Saying so is the whole point: a
  // figure presented without this reads as verified when it is not.
  const costIncomplete = hasProfit && data.costComplete === false;
  const growth =
    periods.previous === null || !hasProfit || previous.data?.netProfit === undefined
      ? null
      : changePercent(Number(data.netProfit), Number(previous.data.netProfit));
  const up = (growth ?? 0) >= 0;

  const profitRows = [
    { key: 'sales', label: t('summary.totalSales'), value: data?.sales, sign: '+' as const },
    { key: 'cogs', label: t('summary.cogs'), value: data?.cogs, sign: '−' as const },
    {
      key: 'expense',
      label: t('summary.expense'),
      value: data?.expenses,
      sign: '−' as const,
    },
    // Commission is owner-only (CLAUDE.md); the backend omits the field without
    // `commission.view`, and this defensive `useCan` gate hides the row even if an
    // older server still returns it.
    ...(canCommission
      ? [
          {
            key: 'commission' as const,
            label: t('summary.commission'),
            value: data?.commissionReceived,
            sign: '+' as const,
          },
        ]
      : []),
  ].filter((row) => row.value !== undefined);

  const infoRows = [
    { key: 'collection', label: t('summary.collection'), value: data?.collection },
    { key: 'due', label: t('summary.due'), value: data?.customerDue },
  ];

  return (
    <section
      aria-labelledby="dash-financial"
      className="flex min-h-0 min-w-0 flex-col gap-1 overflow-y-auto rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-1.5 shadow-[var(--dash-shadow)] lg:h-full"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="dash-financial"
          className="flex items-center gap-1.5 text-sm font-bold text-[var(--dash-fg)]"
        >
          <LayoutGrid aria-hidden className="size-4 text-[var(--dash-primary)]" />
          {t('summary.title')}
        </h2>
        <MonthFilter title={t('summary.title')} filter={filter} tone="panel" withFiscalYear />
      </header>

      <div className="grid min-w-0 gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <ul className="flex min-w-0 flex-col gap-1">
          {profitRows.map((row) => (
            <li key={row.key} className="flex min-w-0 items-baseline justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-1.5">
                <span aria-hidden className={cn('size-2 shrink-0 rounded-full', DOT[row.key])} />
                <span className="truncate text-[var(--dash-fg-muted)]">{row.label}</span>
              </span>
              <span
                className={cn(
                  'shrink-0 font-semibold tabular-nums',
                  row.sign === '+' ? 'text-[var(--dash-success)]' : 'text-[var(--dash-danger)]',
                )}
              >
                {row.sign} {format.moneyRounded(row.value ?? '0')}
              </span>
            </li>
          ))}
          <li className="mt-1 border-t border-[var(--dash-border)] pt-1">
            <ul className="flex flex-col gap-1">
              {infoRows.map((row) => (
                <li
                  key={row.key}
                  className="flex min-w-0 items-baseline justify-between gap-2 text-sm"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      aria-hidden
                      className={cn('size-2 shrink-0 rounded-full', DOT[row.key])}
                    />
                    <span className="truncate text-[var(--dash-fg-muted)]">{row.label}</span>
                  </span>
                  {row.value === undefined ? (
                    <span className="inline-block h-3.5 w-14 shrink-0 animate-pulse rounded bg-[var(--dash-border)]" />
                  ) : (
                    <span className="shrink-0 font-semibold text-[var(--dash-fg)] tabular-nums">
                      {format.moneyRounded(row.value)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </li>
        </ul>

        {canProfit && (
          /*
            Net profit and net cash flow are read as one pair (they answer two
            questions about the same window), so they sit side by side at the same
            size: on narrow widths they stack, on wider ones they share the row.
          */
          <div className={cn('grid min-w-0 grid-cols-1 gap-1', 'sm:grid-cols-2')}>
            <div className="dash-box flex flex-col items-center justify-center gap-1 rounded-lg bg-[var(--dash-green-box-bg)] p-1.5 text-center">
              <span
                aria-hidden
                className="dash-badge inline-flex size-8 items-center justify-center rounded-full bg-[var(--dash-green-badge-bg)] text-[var(--dash-green-badge-fg)]"
              >
                <TrendingUp className="size-4" />
              </span>
              <p className="text-xs font-semibold text-[var(--dash-fg)]">
                {t('summary.netProfit')}
              </p>
              {data?.netProfit === undefined ? (
                <div className="h-6 w-24 animate-pulse rounded bg-[var(--dash-border)]" />
              ) : (
                <p className="text-xl font-bold text-[var(--dash-fg)] tabular-nums">
                  {format.moneyRounded(data.netProfit)}
                </p>
              )}
              {periods.previous !== null && (
                <p
                  className={cn(
                    'text-[11px] font-semibold',
                    growth === null
                      ? 'invisible'
                      : up
                        ? 'text-[var(--dash-success)]'
                        : 'text-[var(--dash-danger)]',
                  )}
                >
                  {/* Invisible until the comparison arrives, but the line already has its height. */}
                  <span aria-hidden>{up ? '▲' : '▼'}</span> {up ? '+' : ''}
                  {(growth ?? 0).toFixed(1)}%{' '}
                  <span className="font-normal text-[var(--dash-fg-muted)]">
                    {t('compare.vsLastMonth')}
                  </span>
                </p>
              )}
            </div>
            <div className="dash-box flex flex-col items-center justify-center gap-1 rounded-lg bg-[var(--dash-blue-box-bg)] p-1.5 text-center">
              <span
                aria-hidden
                className="dash-badge inline-flex size-8 items-center justify-center rounded-full bg-[var(--dash-blue-badge-bg)] text-[var(--dash-blue-badge-fg)]"
              >
                <Wallet className="size-4" />
              </span>
              <p className="text-xs font-semibold text-[var(--dash-fg)]">
                {t('summary.cashFlowNet')}
              </p>
              {data?.cashFlowNet === undefined ? (
                <div className="h-6 w-24 animate-pulse rounded bg-[var(--dash-border)]" />
              ) : (
                <p className="text-xl font-bold text-[var(--dash-fg)] tabular-nums">
                  {format.moneyRounded(data.cashFlowNet)}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
      {costIncomplete && (
        <p
          data-testid="finance-cost-incomplete"
          className="rounded-lg bg-[var(--dash-orange-card-bg)] px-1.25 py-1 text-[11px] leading-snug font-medium text-[var(--dash-fg)]"
        >
          {t('summary.costIncomplete')}
        </p>
      )}
    </section>
  );
}
