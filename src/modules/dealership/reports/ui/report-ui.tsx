'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowDownRight, ArrowUpRight, ChartColumn, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { fieldInput, fieldLabel } from '@/core/ui/filter-bar';
import { Skeleton } from '@/core/ui/skeleton';
import { LoadError } from '../../master-data/shared/states';
import { DISC, INK, type ReportHue } from './hues';
import { Sparkline } from './sparkline';

/**
 * The report pages' look (owner's reference, 2026-12-08): a header with a round tinted icon,
 * a toolbar card for the period, KPI cards with a round icon, a large figure, "vs last period"
 * and a small trend line, titled sections with an accent bar, and tables whose totals row sits on
 * a pastel band. Colours are the `--rpt-*` / `--dash-*` tokens of `.dash-scope` (tokens.css),
 * light and dark. Nothing here adds money up: every figure comes from the API.
 */

export { DISC, INK, type ReportHue } from './hues';

const CARD =
  'rounded-card border border-[var(--rpt-card-border)] bg-[var(--rpt-card-bg)] shadow-[var(--dash-shadow)]';

/** Classes for a report table: the frame, the head row, a body row and the pastel totals row. */
export const REPORT_TABLE = {
  frame: cn('relative overflow-x-auto', CARD),
  table: 'w-full text-left text-sm',
  head: 'border-b border-[var(--rpt-card-border)] bg-tint-sky text-fg',
  row: 'border-b border-[var(--rpt-card-border)] last:border-0',
  total: 'bg-[var(--rpt-total-bg)] text-[var(--rpt-total-fg)] text-base font-bold',
  opening:
    'border-b border-[var(--rpt-card-border)] font-medium italic text-[var(--dash-fg-muted)]',
} as const;

/**
 * The cells of the "Opening Balance" row (API `opening`): the label first, then each column's
 * value by `key`. A column with no value stays empty and, right after the label, joins its cell.
 * Counts are records only, so a `count` column shows a dash.
 */
export function openingCells(
  columns: readonly { key: string }[],
  label: string,
  values: Partial<Record<string, ReactNode>>,
): ReactNode[] {
  return columns.map((column, index) =>
    index === 0 ? label : (values[column.key] ?? (column.key === 'count' ? '—' : null)),
  );
}

/** A report page: its header (round icon, title, a line under it, the print button) and body. */
export function ReportPage({
  icon: Icon,
  hue,
  title,
  subtitle,
  actions,
  children,
}: {
  icon: LucideIcon;
  hue: ReportHue;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="dash-scope space-y-2">
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span
          aria-hidden
          className={cn(
            'dash-disc inline-flex size-14 shrink-0 items-center justify-center rounded-full',
            DISC[hue],
          )}
        >
          <Icon className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl leading-tight font-bold text-[var(--dash-fg)]">{title}</h1>
          {subtitle ? (
            <p className="mt-1 max-w-3xl text-sm text-[var(--dash-fg-muted)]">{subtitle}</p>
          ) : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

/** The card holding a report's choices: grouping and period. */
export function ReportToolbar({ children }: { children: ReactNode }) {
  return <div className={cn(CARD, 'flex flex-wrap items-end gap-1.5 p-1.5')}>{children}</div>;
}

/** Cards side by side: as many as fit, every row filled edge to edge (no empty space). */
export function KpiGrid({ children, busy }: { children: ReactNode; busy?: boolean }) {
  return (
    <div
      className={cn(
        // Flex rather than a grid: a card left alone on the last row grows to fill it.
        'flex flex-wrap gap-1.5 [&>*]:min-w-0 [&>*]:flex-[1_1_13rem]',
        // Phones: two side by side (an odd last one fills its row).
        'max-sm:[&>*]:flex-[1_1_40%]',
        busy && 'opacity-60',
      )}
    >
      {children}
    </div>
  );
}

/**
 * "↑ 12.5% vs last period". `change` is the API's percent with one decimal; `null` (nothing to
 * compare against) and `undefined` (not sent) draw nothing. A rise is good news by default; for
 * spending it is not, so `rising="bad"` colours it the other way.
 */
export function ChangeLine({
  change,
  rising = 'good',
  previous,
}: {
  change: string | null | undefined;
  rising?: 'good' | 'bad';
  /** The earlier window, as a tooltip. */
  previous?: string;
}) {
  const t = useTranslations('dealership.reports.kpi');
  const format = useFormat();
  if (change === null || change === undefined) return null;
  const down = change.startsWith('-');
  const percent = format.number(change.replace(/^-/, ''), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
  if (/^-?0(\.0+)?$/.test(change)) {
    return (
      <p className="text-xs font-medium text-[var(--dash-fg-muted)]" title={previous}>
        {t('same')}
      </p>
    );
  }
  const good = down ? rising === 'bad' : rising === 'good';
  const Arrow = down ? ArrowDownRight : ArrowUpRight;
  return (
    <p
      className={cn(
        'inline-flex items-center gap-1 text-xs font-semibold',
        good ? 'text-[var(--dash-success)]' : 'text-[var(--dash-danger)]',
      )}
      title={previous}
    >
      <Arrow aria-hidden className="size-3.5" />
      <span className="sr-only">{down ? t('down') : t('up')}</span>
      {t('vsLast', { change: percent })}
    </p>
  );
}

/** One figure: round icon, label, the amount large, how it moved and a small trend line. */
export function KpiCard({
  hue,
  icon: Icon,
  label,
  value,
  note,
  change,
  rising,
  previous,
  trend,
  wide = false,
  tone = 'plain',
  negative = false,
}: {
  hue: ReportHue;
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  note?: ReactNode;
  change?: string | null;
  rising?: 'good' | 'bad';
  previous?: string;
  /** The window's own series (days or months), oldest first: drawn, never added up. */
  trend?: readonly (string | null | undefined)[];
  /** Two columns wide where there is room. */
  wide?: boolean;
  /** `due`: the green "customer due" card; `danger`: a figure owed to the business. */
  tone?: 'plain' | 'due' | 'danger';
  /** Below zero (a loss): the amount in red. */
  negative?: boolean;
}) {
  const id = useId();
  return (
    <article
      aria-labelledby={id}
      className={cn(
        'flex min-w-0 flex-col gap-1 p-2',
        tone === 'due'
          ? 'rounded-card border border-[var(--rpt-due-border)] bg-[var(--rpt-due-bg)]'
          : tone === 'danger'
            ? 'rounded-card border border-[var(--rpt-danger-border)] bg-[var(--rpt-danger-bg)]'
            : CARD,
        wide && 'flex-[2_1_26rem]!',
      )}
    >
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden
          className={cn(
            'dash-disc inline-flex size-10 shrink-0 items-center justify-center rounded-full',
            DISC[hue],
          )}
        >
          <Icon className="size-5" />
        </span>
        <p
          id={id}
          className={cn(
            'min-w-0 text-sm leading-tight font-semibold',
            tone === 'due' ? 'text-[var(--rpt-due-fg)]' : 'text-[var(--dash-fg-muted)]',
          )}
        >
          {label}
        </p>
      </div>
      <p
        className={cn(
          'text-2xl leading-tight font-bold [overflow-wrap:anywhere] tabular-nums',
          negative ? 'text-[var(--dash-danger)]' : 'text-[var(--dash-fg)]',
        )}
      >
        {value}
      </p>
      {/* How it moved and its records on the left, the trend line on the right. */}
      <div className="mt-auto flex min-w-0 items-end justify-between gap-1.5">
        <div className="min-w-0 space-y-1">
          <ChangeLine change={change} rising={rising} previous={previous} />
          {note ? <p className="text-xs text-[var(--dash-fg-muted)]">{note}</p> : null}
        </div>
        {trend && trend.length > 1 ? (
          <Sparkline values={trend} className={cn('h-9 w-24 shrink-0', INK[hue])} />
        ) : null}
      </div>
    </article>
  );
}

/** A titled block of the page, the title behind a short accent bar. */
export function ReportSection({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-1">
      <h2 id={id} className="flex items-center gap-2 text-base font-semibold text-[var(--dash-fg)]">
        <span aria-hidden className="h-5 w-1 rounded-full bg-[var(--dash-primary)]" />
        {title}
      </h2>
      {children}
      {note ? <p className="text-sm text-[var(--dash-warning)]">{note}</p> : null}
    </section>
  );
}

/**
 * Nothing in the window: one compact line, so the page keeps no empty block. `message` replaces
 * the two-line text (a section of a page that has other parts).
 */
export function ReportEmpty({ message }: { message?: string }) {
  const t = useTranslations('dealership.reports.common');
  return (
    <div className={cn(CARD, 'flex items-center gap-1.5 px-2', message ? 'py-1.5' : 'py-2.5')}>
      <ChartColumn aria-hidden className="size-6 shrink-0 text-[var(--dash-fg-muted)]" />
      {message ? (
        <p className="text-sm text-[var(--dash-fg-muted)]">{message}</p>
      ) : (
        <div>
          <p className="text-sm font-semibold text-[var(--dash-fg)]">{t('emptyTitle')}</p>
          <p className="text-sm text-[var(--dash-fg-muted)]">{t('emptyDescription')}</p>
        </div>
      )}
    </div>
  );
}

/** While the first answer loads: the cards' and the table's shapes. */
export function ReportLoading({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-2" aria-busy="true">
      <KpiGrid>
        {Array.from({ length: cards }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-card" />
        ))}
      </KpiGrid>
      <div className={cn(CARD, 'space-y-2 p-1')}>
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-full" />
        ))}
      </div>
    </div>
  );
}

/** "1 Dec 2026 – 9 Dec 2026": the earlier window, for the tooltip on "vs last period". */
export function usePreviousLabel() {
  const t = useTranslations('dealership.reports.kpi');
  const format = useFormat();
  return (window: { from: string; to: string } | undefined) =>
    window
      ? t('previous', {
          from: format.date(`${window.from}T00:00:00+06:00`),
          to: format.date(`${window.to}T00:00:00+06:00`),
        })
      : undefined;
}

/** One column of a report table. */
export interface ReportColumn<R> {
  key: string;
  header: string;
  align?: 'right';
  cell: (row: R) => ReactNode;
  /** The cell that names the row (a row header). */
  rowHeader?: boolean;
  /** Codes and numbers that read better in a fixed-width face. */
  mono?: boolean;
}

/**
 * A report's table: header, rows and the pastel totals row. `footer` lines up with the columns;
 * its first entry is the row's name and the empty entries right after it join that cell.
 * `opening` (see `openingCells`) is laid out the same way, as the first body row: the typed
 * opening-balance months, so the rows add up to the total. Pass it on the first page only.
 */
export function ReportTable<R>({
  columns,
  rows,
  rowKey,
  footer,
  opening,
  busy = false,
  dimmed = false,
}: {
  columns: readonly ReportColumn<R>[];
  rows: readonly R[];
  rowKey: (row: R) => string;
  footer?: readonly ReactNode[];
  opening?: readonly ReactNode[] | null;
  busy?: boolean;
  dimmed?: boolean;
}) {
  const right = (column: ReportColumn<R>) =>
    column.align === 'right' ? 'text-right tabular-nums whitespace-nowrap' : undefined;
  const spanOf = (cells: readonly ReactNode[]) => {
    let span = 1;
    while (span < cells.length && cells[span] == null) span += 1;
    return span;
  };
  const span = footer ? spanOf(footer) : 1;
  const openingSpan = opening ? spanOf(opening) : 1;
  return (
    <div className={cn(REPORT_TABLE.frame, dimmed && 'opacity-60')} aria-busy={busy}>
      <table className={REPORT_TABLE.table}>
        <thead className={REPORT_TABLE.head}>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn('px-4 py-3 font-medium whitespace-nowrap', right(column))}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {opening ? (
            <tr className={REPORT_TABLE.opening} data-testid="report-opening-row">
              <th scope="row" colSpan={openingSpan} className="px-4 py-3 text-left">
                {opening[0]}
              </th>
              {columns.slice(openingSpan).map((column, index) => (
                <td key={column.key} className={cn('px-4 py-3', right(column))}>
                  {opening[openingSpan + index]}
                </td>
              ))}
            </tr>
          ) : null}
          {rows.map((row) => (
            <tr key={rowKey(row)} className={REPORT_TABLE.row}>
              {columns.map((column) => {
                const className = cn(
                  'px-4 py-3 text-[var(--dash-fg)]',
                  column.rowHeader && 'font-medium',
                  column.mono && 'font-mono whitespace-nowrap',
                  right(column),
                );
                return column.rowHeader ? (
                  <th key={column.key} scope="row" className={className}>
                    {column.cell(row)}
                  </th>
                ) : (
                  <td key={column.key} className={className}>
                    {column.cell(row)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
        {footer ? (
          <tfoot>
            <tr className={REPORT_TABLE.total}>
              <th scope="row" colSpan={span} className="px-4 py-3 text-left">
                {footer[0]}
              </th>
              {columns.slice(span).map((column, index) => (
                <td key={column.key} className={cn('px-4 py-3', right(column))}>
                  {footer[span + index]}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

/** The "Group by" choice of a report's toolbar. */
export function GroupBySelect<G extends string>({
  value,
  options,
  labelOf,
  onChange,
}: {
  value: G;
  options: readonly G[];
  labelOf: (value: G) => string;
  onChange: (value: G) => void;
}) {
  const t = useTranslations('dealership.reports.common');
  const id = useId();
  return (
    // The name inside the box (as in the list toolbars), so it takes no line of its own on a phone.
    <div className="relative w-full md:w-auto md:min-w-48">
      <label htmlFor={id} className={fieldLabel}>
        {t('groupBy')}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as G)}
        className={fieldInput}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {labelOf(option)}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * A report's answer: card and table shapes while the first answer loads, the error with a retry,
 * then the body (dimmed while the next period loads over the last one).
 */
export function ReportResult<D>({
  query,
  cards,
  children,
}: {
  query: UseQueryResult<D>;
  cards?: number;
  children: (data: D) => ReactNode;
}) {
  if (query.isPending) return <ReportLoading cards={cards} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <div
      className={cn('space-y-2', query.isPlaceholderData && 'opacity-60')}
      aria-busy={query.isFetching}
    >
      {children(query.data)}
    </div>
  );
}
