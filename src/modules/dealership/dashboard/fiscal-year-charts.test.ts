import { describe, expect, it } from 'vitest';
import type { CommissionSeriesResponse, MonthlySeriesRow } from './types';
import { commissionChartPoints } from './commission-panel';
import { buildPoints } from './sales-collection-chart';

const row = (month: string, amount: string): MonthlySeriesRow => ({
  month,
  collection: amount,
  sales: amount,
  salesQuantity: '0.000',
  purchaseQuantity: '0.000',
  purchaseAmount: amount,
});
const label = (key: string) => key;

describe('sales & collection chart points', () => {
  it('"This FY" runs July to June, and months not started yet have no bar', () => {
    const rows = new Map([
      ['2026-07', row('2026-07', '100.00')],
      ['2026-12', row('2026-12', '600.00')],
    ]);
    const points = buildPoints('thisFiscalYear', '2026-12-08', rows, label, true);
    expect(points.map((p) => p.key)).toEqual([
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
    expect(points[0]).toMatchObject({ collection: 100, sales: 100, purchase: 100 });
    expect(points[5]?.raw.sales).toBe('600.00');
    // January to June 2027 have not started.
    expect(points.slice(6).every((p) => p.sales === null && p.collection === null)).toBe(true);
  });

  it('on 30 June the fiscal year is the one that began the July before, all twelve months started', () => {
    const points = buildPoints('thisFiscalYear', '2026-06-30', new Map(), label, false);
    expect(points[0]?.key).toBe('2025-07');
    expect(points[11]?.key).toBe('2026-06');
    expect(points.every((p) => p.purchase === null)).toBe(true);
  });

  it('on 1 July a new fiscal year starts with only July begun', () => {
    const points = buildPoints('thisFiscalYear', '2026-07-01', new Map(), label, false);
    expect(points[0]?.key).toBe('2026-07');
    expect(points[0]?.sales).toBeNull(); // no row yet: nothing is drawn, never a made-up zero
    expect(points.slice(1).every((p) => p.sales === null)).toBe(true);
  });

  it('"Last 12 Months" still ends at this month', () => {
    const points = buildPoints('last12', '2026-12-08', new Map(), label, false);
    expect(points[0]?.key).toBe('2026-01');
    expect(points[11]?.key).toBe('2026-12');
  });
});

describe('commission chart points', () => {
  const series = (fiscalYear: number, months: [string, string][]): CommissionSeriesResponse => ({
    fiscalYear,
    months: months.map(([month, received]) => ({ month, received })),
    yearReceived: '0.00',
    lifetimeReceived: '0.00',
  });

  it('puts this fiscal year against the one before, month by month from July', () => {
    const points = commissionChartPoints(
      '2026-12-08',
      series(2026, [
        ['2026-07', '50.00'],
        ['2026-12', '70.00'],
      ]),
      series(2025, [
        ['2025-07', '40.00'],
        ['2026-01', '30.00'],
      ]),
      label,
    );
    expect(points.map((p) => p.key)[0]).toBe('2026-07');
    expect(points[0]).toMatchObject({ current: 50, previous: 40 });
    expect(points[5]).toMatchObject({ key: '2026-12', current: 70 });
    // January 2027 has not started; last fiscal year's January (2026) is still drawn.
    expect(points[6]).toMatchObject({ key: '2027-01', current: null, previous: 30 });
  });
});
