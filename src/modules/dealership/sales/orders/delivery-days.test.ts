import { describe, expect, it } from 'vitest';
import { parseDays, promisedDate, windowForDays } from './delivery-days';

describe('delivery days', () => {
  it('reads whole days only, up to a year', () => {
    expect(parseDays('5')).toBe(5);
    expect(parseDays(' 0 ')).toBe(0);
    expect(parseDays('365')).toBe(365);
    for (const bad of ['', '-1', '1.5', 'abc', '366', '1000'])
      expect(parseDays(bad), bad).toBeNull();
  });

  it('maps days to the API window', () => {
    expect(windowForDays(0)).toBe('today');
    expect(windowForDays(1)).toBe('two_days');
    expect(windowForDays(2)).toBe('two_days');
    expect(windowForDays(3)).toBe('one_week');
    expect(windowForDays(40)).toBe('one_week');
  });

  it('adds the days to the order date', () => {
    expect(promisedDate('2026-12-13', '5')).toBe('2026-12-18');
    expect(promisedDate('2026-12-30', '3')).toBe('2027-01-02');
    expect(promisedDate('2026-12-13', '')).toBeNull();
    expect(promisedDate('', '5')).toBeNull();
  });
});
