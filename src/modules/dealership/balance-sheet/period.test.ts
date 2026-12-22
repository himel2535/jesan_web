import { describe, expect, it } from 'vitest';
import { anchorDate, periodOf } from './period';

describe('periodOf', () => {
  it('shows one day against the day before', () => {
    expect(periodOf('daily', '2026-03-01', '2026-12-22')).toEqual({
      from: '2026-03-01',
      to: '2026-03-01',
      compareDate: '2026-02-28',
    });
  });

  it('ends a month on its last day, or today when it is still running', () => {
    expect(periodOf('monthly', '2024-02-10', '2026-12-22')).toEqual({
      from: '2024-02-01',
      to: '2024-02-29',
      compareDate: '2024-01-31',
    });
    expect(periodOf('monthly', '2026-12-05', '2026-12-22').to).toBe('2026-12-22');
  });

  it('takes a year to be the fiscal year, July to June', () => {
    expect(periodOf('yearly', '2026-03-15', '2026-12-22')).toEqual({
      from: '2025-07-01',
      to: '2026-06-30',
      compareDate: '2025-06-30',
    });
  });

  it('falls back to today for a date that is not real or not yet here', () => {
    expect(anchorDate('2026-02-31', '2026-12-22')).toBe('2026-12-22');
    expect(anchorDate('2027-01-01', '2026-12-22')).toBe('2026-12-22');
    expect(anchorDate('2026-01-01', '2026-12-22')).toBe('2026-01-01');
  });
});
