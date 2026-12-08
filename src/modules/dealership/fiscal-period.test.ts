import { describe, expect, it } from 'vitest';
import {
  calendarYearOfMonth,
  currentFiscalYearRange,
  fiscalMonthKeys,
  fiscalMonths,
  fiscalYearLabel,
  fiscalYearOf,
  fiscalYearOptions,
  fiscalYearShortLabel,
  monthLabel,
} from './fiscal-period';

describe('fiscalYearOf', () => {
  it('30 June belongs to the fiscal year that started the previous July', () => {
    expect(fiscalYearOf('2025-06-30')).toBe(2024);
  });

  it('1 July starts the next fiscal year', () => {
    expect(fiscalYearOf('2025-07-01')).toBe(2025);
  });

  it('December is still the fiscal year itself', () => {
    expect(fiscalYearOf('2024-12-31')).toBe(2024);
  });

  it('January belongs to the fiscal year that started the previous July', () => {
    expect(fiscalYearOf('2025-01-15')).toBe(2024);
  });
});

describe('calendarYearOfMonth', () => {
  it('July through December are the fiscal year itself', () => {
    expect(calendarYearOfMonth(2024, 7)).toBe(2024);
    expect(calendarYearOfMonth(2024, 12)).toBe(2024);
  });

  it('January through June are the following calendar year', () => {
    expect(calendarYearOfMonth(2024, 1)).toBe(2025);
    expect(calendarYearOfMonth(2024, 6)).toBe(2025);
  });
});

describe('fiscalMonths', () => {
  it('runs July through December, then January through June', () => {
    expect(fiscalMonths()).toEqual([7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6]);
  });
});

describe('fiscalYearLabel', () => {
  it('shows the fiscal year and its July-June range in English', () => {
    expect(fiscalYearLabel(2024, 'en')).toBe('FY 2024 (Jul 2024 – Jun 2025)');
  });

  it('shows the fiscal year number in Bangla digits, in Bangla', () => {
    expect(fiscalYearLabel(2024, 'bn')).toContain('২০২৪');
  });
});

describe('monthLabel', () => {
  it('shows the calendar month and year in English', () => {
    expect(monthLabel(2024, 7, 'en')).toBe('July 2024');
    expect(monthLabel(2024, 1, 'en')).toBe('January 2025');
  });

  it('shows the Bangla month name in Bangla', () => {
    expect(monthLabel(2024, 7, 'bn')).toContain('জুলাই');
    expect(monthLabel(2024, 7, 'bn')).toContain('২০২৪');
  });
});

describe('fiscalYearOptions', () => {
  it('lists the current fiscal year first, then the requested number of earlier years', () => {
    expect(fiscalYearOptions('2025-08-15', 3)).toEqual([2025, 2024, 2023, 2022]);
  });

  it('defaults to 5 earlier years', () => {
    expect(fiscalYearOptions('2025-08-15')).toHaveLength(6);
  });
});

describe('currentFiscalYearRange', () => {
  it('runs from the 1st of July to today, whatever month of the year it is', () => {
    expect(currentFiscalYearRange('2026-11-30')).toEqual({ from: '2026-07-01', to: '2026-11-30' });
    // January to June belong to the fiscal year that started the July before.
    expect(currentFiscalYearRange('2027-03-05')).toEqual({ from: '2026-07-01', to: '2027-03-05' });
    expect(currentFiscalYearRange('2027-06-30')).toEqual({ from: '2026-07-01', to: '2027-06-30' });
  });

  it('starts a new window on 1 July itself', () => {
    expect(currentFiscalYearRange('2027-07-01')).toEqual({ from: '2027-07-01', to: '2027-07-01' });
  });
});

describe('fiscalMonthKeys', () => {
  it('lists July to June, with January to June in the next calendar year', () => {
    expect(fiscalMonthKeys(2026)).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
      '2027-04',
      '2027-05',
      '2027-06',
    ]);
  });
});

describe('fiscalYearShortLabel', () => {
  it('names a fiscal year by its two calendar years', () => {
    expect(fiscalYearShortLabel(2026, 'en')).toBe('2026–27');
    expect(fiscalYearShortLabel(2026, 'bn')).toBe('২০২৬–২৭');
    expect(fiscalYearShortLabel(2099, 'en')).toBe('2099–00');
  });
});
