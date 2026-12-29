'use client';

import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useId } from 'react';
import type { Locale } from '@/core/i18n/config';
import { businessToday, formatDate, formatNumber } from '@/core/i18n/format';
import { cn } from '@/core/ui/cn';
import { inputClass } from '@/core/ui/text-field';
import { monthEndOf, shiftDays } from '../dashboard/periods';
import {
  MAX_FISCAL_YEAR,
  MIN_FISCAL_YEAR,
  fiscalYearLabel,
  fiscalYearOf,
  fiscalYearOptions,
  fiscalYearShortLabel,
} from '../fiscal-period';
import { LIFETIME_FROM } from '../expenses/shared';
import { dateParam, useBusinessDay, useSetFilters } from './shared';

/**
 * The report's window: one day, one month, one fiscal year (July–June), all time or chosen dates.
 * Day, month and year each pick any one, with ‹ › to step back and forth, so "previous month" is
 * one click. "All time" is the business's whole life: `LIFETIME_FROM` (as on the dashboard) to today.
 */
export const REPORT_RANGES = ['day', 'month', 'fiscalYear', 'all', 'custom'] as const;
export type ReportRange = (typeof REPORT_RANGES)[number];

export interface ReportRangeState {
  range: ReportRange;
  /** Sent to the API as is. Always set except for "custom" with an empty date box. */
  from: string | undefined;
  to: string | undefined;
  /** The chosen day (`range: 'day'`). */
  date?: string;
  /** The chosen month, `YYYY-MM` (`range: 'month'`). */
  month?: string;
  /** The chosen fiscal year, 2026 = July 2026 – June 2027 (`range: 'fiscalYear'`). */
  fiscalYear?: number;
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Reads `?month=YYYY-MM`, ignoring anything else. */
function monthParam(params: URLSearchParams): string | undefined {
  const value = params.get('month');
  return value && MONTH.test(value) ? value : undefined;
}

/** Reads `?fy=2026` inside the supported years, ignoring anything else. */
function fiscalYearParam(params: URLSearchParams): number | undefined {
  const value = params.get('fy');
  if (!value || !/^\d{4}$/.test(value)) return undefined;
  const year = Number(value);
  return year >= MIN_FISCAL_YEAR && year <= MAX_FISCAL_YEAR ? year : undefined;
}

/**
 * The window of a whole period, cut at `today` while it is still running (as the API's own
 * default does), so "this month" is the 1st to today; a past period runs to its last day, a future
 * one too (it is simply empty).
 */
export function periodWindow(from: string, end: string, today: string) {
  return { from, to: from <= today && today < end ? today : end };
}

/** The window of `YYYY-MM` on `today`. */
export function monthWindow(month: string, today: string) {
  const from = `${month}-01`;
  return periodWindow(from, monthEndOf(from), today);
}

/** The window of a fiscal year (1 July – 30 June) on `today`. */
export function fiscalYearWindow(fiscalYear: number, today: string) {
  return periodWindow(`${String(fiscalYear)}-07-01`, `${String(fiscalYear + 1)}-06-30`, today);
}

/** `YYYY-MM` moved by `months`. */
export function shiftMonth(month: string, months: number): string {
  const year = Number(month.slice(0, 4));
  const index = year * 12 + Number(month.slice(5, 7)) - 1 + months;
  return `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/**
 * Reads the window from the URL: `?range=` (`month` when absent), then the period it names —
 * `date`, `month` or `fy` (today's when absent) — or, for `custom`, the `from`/`to` dates. A link
 * with `from`/`to` but no `range` (a dashboard card, an older bookmark) opens as "custom" on
 * exactly those dates; the older `?range=today` opens as today.
 */
export function readReportRange(params: URLSearchParams, today: string): ReportRangeState {
  const raw = params.get('range') === 'today' ? 'day' : params.get('range');
  const from = dateParam(params, 'from');
  const to = dateParam(params, 'to');
  const range: ReportRange =
    raw && (REPORT_RANGES as readonly string[]).includes(raw)
      ? (raw as ReportRange)
      : from || to
        ? 'custom'
        : 'month';
  if (range === 'custom') return { range, from, to };
  if (range === 'all') return { range, from: LIFETIME_FROM, to: today };
  if (range === 'day') {
    const date = dateParam(params, 'date') ?? today;
    return { range, from: date, to: date, date };
  }
  if (range === 'fiscalYear') {
    const fiscalYear = fiscalYearParam(params) ?? fiscalYearOf(today);
    return { range, fiscalYear, ...fiscalYearWindow(fiscalYear, today) };
  }
  const month = monthParam(params) ?? today.slice(0, 7);
  return { range, month, ...monthWindow(month, today) };
}

export function useReportRange(): ReportRangeState {
  const params = useSearchParams();
  return readReportRange(params, businessToday());
}

/** "December 2026" / "ডিসেম্বর ২০২৬". */
export function monthName(month: string, locale: Locale): string {
  return formatDate(`${month}-01T00:00:00+06:00`, locale, { month: 'long', year: 'numeric' });
}

/**
 * The period in words, for the page and the printed sheet: "8 Dec 2026", "December 2026",
 * "FY 2026 (Jul 2026 – Jun 2027)" or "1 Dec 2026 – 8 Dec 2026".
 */
export function usePeriodLabel() {
  const t = useTranslations('dealership.reports');
  const locale = useLocale() as Locale;
  const day = useBusinessDay();
  return (state: ReportRangeState): string => {
    if (state.range === 'month' && state.month) return monthName(state.month, locale);
    if (state.range === 'fiscalYear' && state.fiscalYear !== undefined) {
      return fiscalYearLabel(state.fiscalYear, locale);
    }
    if (state.range === 'all') return t('range.allUntil', { date: day(state.to ?? '') });
    if (!state.from && !state.to) return t('range.allDates');
    if (state.from && state.to) {
      return state.from === state.to
        ? day(state.from)
        : t('range.window', { from: day(state.from), to: day(state.to) });
    }
    return state.from
      ? t('range.since', { date: day(state.from) })
      : t('range.until', { date: day(state.to ?? '') });
  };
}

/** The query string of a window, to carry it to the printed sheet (and back). */
export function rangeParams(state: ReportRangeState): Record<string, string | undefined> {
  return {
    range: state.range,
    date: state.range === 'day' ? state.date : undefined,
    month: state.range === 'month' ? state.month : undefined,
    fy: state.range === 'fiscalYear' ? String(state.fiscalYear) : undefined,
    from: state.range === 'custom' ? state.from : undefined,
    to: state.range === 'custom' ? state.to : undefined,
  };
}

const MONTHS = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, '0'));

/**
 * The period row every dated report shows above its table: Day · Month · Fiscal year · Custom,
 * then the control for that one — a date, a month and year, a fiscal year, or two dates — with
 * ‹ › beside the first three. Each change goes to the URL and back to page 1.
 */
export function ReportRangeFilter({ state }: { state: ReportRangeState }) {
  const t = useTranslations('dealership.reports');
  const locale = useLocale() as Locale;
  const id = useId();
  const setFilters = useSetFilters();
  const today = businessToday();
  const periodLabel = usePeriodLabel();

  /** Writes a window; every other period key is cleared so the URL says one thing. */
  const go = (next: Partial<ReportRangeState> & { range: ReportRange }) =>
    setFilters({
      range: next.range === 'month' ? undefined : next.range,
      date: next.range === 'day' ? next.date : undefined,
      month: next.range === 'month' ? next.month : undefined,
      fy: next.range === 'fiscalYear' ? String(next.fiscalYear) : undefined,
      from: next.range === 'custom' ? next.from : undefined,
      to: next.range === 'custom' ? next.to : undefined,
    });

  const choose = (range: ReportRange) => {
    // From "All time" a period opens on today's, not on the year 2000.
    const lifetime = state.range === 'all';
    const start = !lifetime && state.from && state.from <= today ? state.from : today;
    if (range === 'all') go({ range });
    else if (range === 'custom') go({ range, from: state.from, to: state.to });
    else if (range === 'day') go({ range, date: state.to && state.to <= today ? state.to : today });
    else if (range === 'month') go({ range, month: start.slice(0, 7) });
    else go({ range, fiscalYear: fiscalYearOf(start) });
  };

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg max-md:sr-only">
      {text}
    </label>
  );

  const stepper = (previous: () => void, next: () => void, control: React.ReactNode) => (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={previous}
        aria-label={t('range.previous')}
        className="inline-flex size-10 items-center justify-center rounded-full border border-border bg-surface text-fg hover:bg-surface-muted"
      >
        <ChevronLeft aria-hidden className="size-4" />
      </button>
      {control}
      <button
        type="button"
        onClick={next}
        aria-label={t('range.next')}
        className="inline-flex size-10 items-center justify-center rounded-full border border-border bg-surface text-fg hover:bg-surface-muted"
      >
        <ChevronRight aria-hidden className="size-4" />
      </button>
    </div>
  );

  const currentYear = Number(today.slice(0, 4));
  const month = state.month ?? today.slice(0, 7);
  const monthYear = Number(month.slice(0, 4));
  const years = Array.from(
    { length: Math.max(currentYear, monthYear) - MIN_FISCAL_YEAR + 2 },
    (_, index) => Math.max(currentYear, monthYear) + 1 - index,
  );
  const fiscalYear = state.fiscalYear ?? fiscalYearOf(today);
  const fiscalYears = fiscalYearOptions(today, Math.max(10, fiscalYearOf(today) - fiscalYear));

  return (
    <>
      {/* Phones: the row of periods scrolls inside its own width, never the page. */}
      <div className="min-w-0 max-md:w-full">
        <span
          id={`${id}-range`}
          className="mb-1.5 block text-sm font-medium text-fg max-md:sr-only"
        >
          {t('range.label')}
        </span>
        <div
          role="group"
          aria-labelledby={`${id}-range`}
          className="flex [scrollbar-width:none] items-center gap-1 overflow-x-auto rounded-full bg-[var(--rpt-chip-bg)] p-1 md:flex-wrap"
        >
          {REPORT_RANGES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={state.range === value}
              onClick={() => choose(value)}
              className={cn(
                'inline-flex min-h-10 shrink-0 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors md:px-4',
                state.range === value
                  ? 'bg-primary text-primary-fg shadow-sm'
                  : 'text-fg hover:bg-surface',
              )}
            >
              {t(`range.${value}`)}
            </button>
          ))}
        </div>
      </div>

      {state.range === 'day' ? (
        <div>
          {label(`${id}-date`, t('range.date'))}
          {stepper(
            () => go({ range: 'day', date: shiftDays(state.date ?? today, -1) }),
            () => go({ range: 'day', date: shiftDays(state.date ?? today, 1) }),
            <input
              id={`${id}-date`}
              type="date"
              value={state.date ?? ''}
              onChange={(e) => go({ range: 'day', date: e.target.value || today })}
              className={inputClass}
            />,
          )}
        </div>
      ) : null}

      {state.range === 'month' ? (
        <div>
          <span
            id={`${id}-month`}
            className="mb-1.5 block text-sm font-medium text-fg max-md:sr-only"
          >
            {t('range.monthPicker')}
          </span>
          {stepper(
            () => go({ range: 'month', month: shiftMonth(month, -1) }),
            () => go({ range: 'month', month: shiftMonth(month, 1) }),
            <div role="group" aria-labelledby={`${id}-month`} className="flex gap-1">
              <select
                aria-label={t('range.monthOfYear')}
                value={month.slice(5, 7)}
                onChange={(e) =>
                  go({ range: 'month', month: `${month.slice(0, 4)}-${e.target.value}` })
                }
                className={cn(inputClass, 'min-w-40')}
              >
                {MONTHS.map((mm) => (
                  <option key={mm} value={mm}>
                    {formatDate(`2000-${mm}-01T00:00:00+06:00`, locale, { month: 'long' })}
                  </option>
                ))}
              </select>
              <select
                aria-label={t('range.year')}
                value={String(monthYear)}
                onChange={(e) =>
                  go({ range: 'month', month: `${e.target.value}-${month.slice(5, 7)}` })
                }
                className={inputClass}
              >
                {years.map((year) => (
                  <option key={year} value={String(year)}>
                    {formatNumber(year, locale, { useGrouping: false })}
                  </option>
                ))}
              </select>
            </div>,
          )}
        </div>
      ) : null}

      {state.range === 'fiscalYear' ? (
        <div>
          {label(`${id}-fy`, t('range.fiscalYearPicker'))}
          {stepper(
            () =>
              go({ range: 'fiscalYear', fiscalYear: Math.max(MIN_FISCAL_YEAR, fiscalYear - 1) }),
            () =>
              go({ range: 'fiscalYear', fiscalYear: Math.min(MAX_FISCAL_YEAR, fiscalYear + 1) }),
            <select
              id={`${id}-fy`}
              value={String(fiscalYear)}
              onChange={(e) => go({ range: 'fiscalYear', fiscalYear: Number(e.target.value) })}
              className={inputClass}
            >
              {[...new Set([fiscalYear + 1, ...fiscalYears, fiscalYear])]
                .filter((year) => year <= MAX_FISCAL_YEAR && year >= MIN_FISCAL_YEAR)
                .sort((a, b) => b - a)
                .map((year) => (
                  <option key={year} value={String(year)}>
                    {fiscalYearShortLabel(year, locale)}
                  </option>
                ))}
            </select>,
          )}
        </div>
      ) : null}

      {state.range === 'custom' ? (
        <>
          <div>
            {label(`${id}-from`, t('common.from'))}
            <input
              id={`${id}-from`}
              type="date"
              value={state.from ?? ''}
              max={state.to}
              onChange={(e) =>
                go({ range: 'custom', from: e.target.value || undefined, to: state.to })
              }
              className={inputClass}
            />
          </div>
          <div>
            {label(`${id}-to`, t('common.to'))}
            <input
              id={`${id}-to`}
              type="date"
              value={state.to ?? ''}
              min={state.from}
              onChange={(e) =>
                go({ range: 'custom', from: state.from, to: e.target.value || undefined })
              }
              className={inputClass}
            />
          </div>
        </>
      ) : state.from && state.to ? (
        <p
          className={cn(
            'inline-flex min-h-10 items-center gap-2 self-end rounded-full bg-[var(--rpt-chip-bg)] px-4 text-sm font-medium text-fg',
            // Phones: the stepper already names the day, month or year; the dates stay on desktop.
            state.range !== 'all' && 'max-md:hidden',
          )}
          aria-live="polite"
        >
          <CalendarDays aria-hidden className="size-4 text-fg-muted" />
          {state.range === 'day' || state.range === 'all'
            ? periodLabel(state)
            : t('range.window', {
                from: formatDate(`${state.from}T00:00:00+06:00`, locale),
                to: formatDate(`${state.to}T00:00:00+06:00`, locale),
              })}
        </p>
      ) : null}
    </>
  );
}
