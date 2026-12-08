import type { Locale } from '@/core/i18n/config';
import { businessToday, formatDate, formatNumber } from '@/core/i18n/format';

/**
 * The fiscal year runs July to June (jesan-api `fiscal-period.ts`, docs/API.md §১৪-খ):
 * `fiscalYear: 2024` means July 2024 - June 2025. Month 7-12 belongs to the fiscal year itself;
 * 1-6 belongs to the calendar year after it. Nothing here touches money — display and the
 * fiscal-year dropdown only, exactly mirroring the backend's own conversion.
 */

export const MIN_FISCAL_YEAR = 2000;
export const MAX_FISCAL_YEAR = 2100;

/** The fiscal year a calendar date falls in, e.g. 2025-01-15 and 2024-08-01 are both FY 2024. */
export function fiscalYearOf(date: string | Date = businessToday()): number {
  const iso = date instanceof Date ? businessToday(date) : date;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  return month >= 7 ? year : year - 1;
}

/** Calendar year of a fiscal year + month, e.g. (2024, 7) is 2024 and (2024, 1) is 2025. */
export function calendarYearOfMonth(fiscalYear: number, month: number): number {
  return month >= 7 ? fiscalYear : fiscalYear + 1;
}

/** Months of a fiscal year in order: July through December, then January through June. */
export function fiscalMonths(): readonly number[] {
  return [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];
}

/** "FY 2024 (Jul 2024 – Jun 2025)"; month abbreviations come from Intl, never hardcoded. */
export function fiscalYearLabel(fiscalYear: number, locale: Locale): string {
  const startYear = formatNumber(fiscalYear, locale, { useGrouping: false });
  const endYear = formatNumber(fiscalYear + 1, locale, { useGrouping: false });
  const start = formatDate(`${fiscalYear}-07-01T00:00:00+06:00`, locale, { month: 'short' });
  const end = formatDate(`${fiscalYear + 1}-06-01T00:00:00+06:00`, locale, { month: 'short' });
  return `FY ${startYear} (${start} ${startYear} – ${end} ${endYear})`;
}

/** "জুলাই ২০২৪" / "July 2024": the calendar month and year of a fiscal year + month. */
export function monthLabel(fiscalYear: number, month: number, locale: Locale): string {
  const calendarYear = calendarYearOfMonth(fiscalYear, month);
  const mm = String(month).padStart(2, '0');
  return formatDate(`${calendarYear}-${mm}-01T00:00:00+06:00`, locale, {
    month: 'long',
    year: 'numeric',
  });
}

/** Fiscal-year dropdown options: the current fiscal year first, then `back` earlier ones. */
export function fiscalYearOptions(today: string = businessToday(), back = 5): number[] {
  const current = fiscalYearOf(today);
  return Array.from({ length: back + 1 }, (_, i) => current - i);
}

/**
 * The current fiscal year as a date window: its 1st of July up to `today` (the year is never
 * longer than that, so `to` is always today). Used by the "This fiscal year" buttons and filter
 * options; the API counts a typed Opening Balance month only when the window holds its 1st, so a
 * window that starts on 1 July picks up the whole year's typed months (docs/API.md §১৪-খ).
 */
export function currentFiscalYearRange(today: string = businessToday()): {
  from: string;
  to: string;
} {
  return { from: `${fiscalYearOf(today)}-07-01`, to: today };
}

/** The twelve `YYYY-MM` month keys of a fiscal year, July first and June last. */
export function fiscalMonthKeys(fiscalYear: number): string[] {
  return fiscalMonths().map(
    (month) =>
      `${String(calendarYearOfMonth(fiscalYear, month))}-${String(month).padStart(2, '0')}`,
  );
}

/** "2026–27" / "২০২৬–২৭": a short fiscal-year name for dropdowns and pills. */
export function fiscalYearShortLabel(fiscalYear: number, locale: Locale): string {
  const start = formatNumber(fiscalYear, locale, { useGrouping: false });
  const end = formatNumber((fiscalYear + 1) % 100, locale, {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  return `${start}–${end}`;
}
