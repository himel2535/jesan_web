import { addDays } from '@/core/lib/date-math';
import { fiscalYearOf } from '../fiscal-period';

export const PERIOD_VIEWS = ['allTime', 'daily', 'monthly', 'yearly'] as const;
export type PeriodView = (typeof PERIOD_VIEWS)[number];

export interface Period {
  /** First day of the day, month or fiscal year; `undefined` for all time. */
  from: string | undefined;
  /** Its last day, never later than today: the day the balance sheet stands at. */
  to: string;
  /** The last day before it starts: what the sheet is compared with. */
  compareDate: string | undefined;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** The day before a valid `YYYY-MM-DD`. */
const dayBefore = (iso: string) => addDays(iso, -1) ?? iso;

/**
 * The window a view shows around `date` (`YYYY-MM-DD`, not after `today`). A year is the
 * fiscal year, July to June. Calendar arithmetic only; no money.
 */
export function periodOf(view: PeriodView, date: string, today: string): Period {
  if (view === 'allTime') return { from: undefined, to: today, compareDate: undefined };
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  let from = date;
  let end = date;
  if (view === 'monthly') {
    from = `${year}-${pad(month)}-01`;
    const nextMonth = month === 12 ? `${year + 1}-01-01` : `${year}-${pad(month + 1)}-01`;
    end = dayBefore(nextMonth);
  } else if (view === 'yearly') {
    const fiscal = fiscalYearOf(date);
    from = `${fiscal}-07-01`;
    end = `${fiscal + 1}-06-30`;
  }
  return { from, to: end > today ? today : end, compareDate: dayBefore(from) };
}

/** Reads `?date=`: a real day, not in the future; anything else is today. */
export function anchorDate(value: string | null, today: string): string {
  if (!value || addDays(value, 0) === null || value > today) return today;
  return value;
}
