import { describe, expect, it } from 'vitest';
import { addDays } from './date-math';

describe('addDays', () => {
  it('adds days inside a month and across month and year ends', () => {
    expect(addDays('2026-12-13', 0)).toBe('2026-12-13');
    expect(addDays('2026-12-13', 5)).toBe('2026-12-18');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01');
  });
  it('knows leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });
  it('refuses bad input', () => {
    expect(addDays('2026-02-31', 1)).toBeNull();
    expect(addDays('13/12/2026', 1)).toBeNull();
    expect(addDays('2026-12-13', 1.5)).toBeNull();
  });
});
