'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { MonthYearSelection } from './periods';
import { PeriodPills, type PillHue, type PillTone } from './period-pills';
import { MonthYearSelect } from './month-year-select';

/**
 * State of a "month · year · This FY · All Time" filter. Picking a month or year leaves the other
 * two; clicking This FY (July to today) or All Time shows that window, and clicking the same one
 * again returns to the last chosen month.
 */
export function useMonthFilter(today: string) {
  const initial = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  const [selection, setSelection] = useState<MonthYearSelection>({ kind: 'month', ...initial });
  const [last, setLast] = useState(initial);
  return {
    selection,
    last,
    pick: (year: number, month: number) => {
      setLast({ year, month });
      setSelection({ kind: 'month', year, month });
    },
    toggleAll: () => {
      setSelection((current) =>
        current.kind === 'lifetime' ? { kind: 'month', ...last } : { kind: 'lifetime' },
      );
    },
    toggleFiscal: () => {
      setSelection((current) =>
        current.kind === 'fiscal' ? { kind: 'month', ...last } : { kind: 'fiscal' },
      );
    },
  };
}

export type MonthFilterState = ReturnType<typeof useMonthFilter>;

/** The one-line pill row for a `useMonthFilter`. `title` names the card or panel it filters. */
export function MonthFilter({
  title,
  filter,
  hue = 'blue',
  tone = 'card',
  fill = false,
  withFiscalYear = false,
}: {
  title: string;
  filter: MonthFilterState;
  hue?: PillHue;
  tone?: PillTone;
  /** KPI cards: the row fills the card's width from `sm` up, with no gap at the end. */
  fill?: boolean;
  /**
   * Adds a "This FY" pill (July to today). Off on the KPI cards, whose one-line row has no room
   * for a third control; on for the Financial Summary, the panel the year-end update is read from.
   */
  withFiscalYear?: boolean;
}) {
  const t = useTranslations('dealership.dashboard');
  return (
    <div
      className={
        fill
          ? 'flex flex-nowrap items-center justify-end gap-0.5 sm:w-full sm:gap-1'
          : 'flex flex-nowrap items-center justify-end gap-0.5 sm:gap-1'
      }
    >
      <MonthYearSelect
        title={title}
        year={filter.last.year}
        month={filter.last.month}
        tone={tone}
        fill={fill}
        onChange={filter.pick}
      />
      <PeriodPills
        label={t('periodFor', { title })}
        value={filter.selection.kind === 'month' ? '' : filter.selection.kind}
        hue={hue}
        tone={tone}
        fill={fill}
        options={[
          ...(withFiscalYear ? [{ value: 'fiscal' as const, label: t('period.fiscalYear') }] : []),
          { value: 'lifetime' as const, label: t('period.allTime') },
        ]}
        onChange={(next) => (next === 'fiscal' ? filter.toggleFiscal() : filter.toggleAll())}
      />
    </div>
  );
}
