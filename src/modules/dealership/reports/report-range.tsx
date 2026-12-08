'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { businessToday } from '@/core/i18n/format';
import { cn } from '@/core/ui/cn';
import { inputClass } from '@/core/ui/text-field';
import { currentFiscalYearRange } from '../fiscal-period';
import { dateParam, useBusinessDay, useSetFilters } from './shared';

/** The report's window: today, this month (the default), this fiscal year, or chosen dates. */
export const REPORT_RANGES = ['today', 'month', 'fiscalYear', 'custom'] as const;
export type ReportRange = (typeof REPORT_RANGES)[number];

export interface ReportRangeState {
  range: ReportRange;
  /** Sent to the API as is. Always set except for "custom" with an empty date box. */
  from: string | undefined;
  to: string | undefined;
}

/**
 * The window a preset covers on `today`. "This month" is 1st → today (the API's own default) and
 * "This FY" is 1 July → today, so an Opening Balance month counts whenever its 1st is inside.
 */
export function presetWindow(
  range: Exclude<ReportRange, 'custom'>,
  today: string,
): { from: string; to: string } {
  if (range === 'today') return { from: today, to: today };
  if (range === 'fiscalYear') return currentFiscalYearRange(today);
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

/**
 * Reads the window from the URL: `?range=` (`month` when absent), and for `custom` the `from`/`to`
 * dates. A link with `from`/`to` but no `range` (a dashboard card, an older bookmark) opens as
 * "custom" on exactly those dates.
 */
export function readReportRange(params: URLSearchParams, today: string): ReportRangeState {
  const raw = params.get('range');
  const from = dateParam(params, 'from');
  const to = dateParam(params, 'to');
  const range: ReportRange =
    raw && (REPORT_RANGES as readonly string[]).includes(raw)
      ? (raw as ReportRange)
      : from || to
        ? 'custom'
        : 'month';
  if (range === 'custom') return { range, from, to };
  return { range, ...presetWindow(range, today) };
}

export function useReportRange(): ReportRangeState {
  const params = useSearchParams();
  return readReportRange(params, businessToday());
}

/**
 * The toggle row every dated report shows above its table: Today · This month · This FY · Custom
 * dates. A preset shows the dates it covers; "Custom dates" shows the two date boxes, starting from
 * the window that was on screen. Each change goes to the URL and back to page 1.
 */
export function ReportRangeFilter({ state }: { state: ReportRangeState }) {
  const t = useTranslations('dealership.reports');
  const id = useId();
  const day = useBusinessDay();
  const setFilters = useSetFilters();

  const choose = (next: ReportRange) => {
    if (next === 'custom') {
      setFilters({ range: 'custom', from: state.from, to: state.to });
      return;
    }
    setFilters({ range: next === 'month' ? undefined : next, from: undefined, to: undefined });
  };

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  return (
    <>
      <div>
        <span id={`${id}-range`} className="mb-1.5 block text-sm font-medium text-fg">
          {t('range.label')}
        </span>
        <div
          role="group"
          aria-labelledby={`${id}-range`}
          className="flex flex-wrap items-center gap-0.5 rounded-lg border border-border p-0.5"
        >
          {REPORT_RANGES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={state.range === value}
              onClick={() => choose(value)}
              className={cn(
                'inline-flex min-h-10 items-center rounded-md px-3 text-sm font-medium',
                state.range === value
                  ? 'bg-primary text-primary-fg'
                  : 'text-fg hover:bg-surface-muted',
              )}
            >
              {t(`range.${value}`)}
            </button>
          ))}
        </div>
      </div>

      {state.range === 'custom' ? (
        <>
          <div>
            {label(`${id}-from`, t('common.from'))}
            <input
              id={`${id}-from`}
              type="date"
              value={state.from ?? ''}
              max={state.to}
              onChange={(e) => setFilters({ range: 'custom', from: e.target.value || undefined })}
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
              onChange={(e) => setFilters({ range: 'custom', to: e.target.value || undefined })}
              className={inputClass}
            />
          </div>
        </>
      ) : state.from && state.to ? (
        <p className="flex min-h-10 items-center text-sm text-fg-muted" aria-live="polite">
          {state.from === state.to
            ? day(state.from)
            : t('range.window', { from: day(state.from), to: day(state.to) })}
        </p>
      ) : null}
    </>
  );
}
