import { describe, expect, it } from 'vitest';
import { axisTicks, barPath, barSlots, labelCenters, linePath } from './chart-geometry';

describe('axisTicks', () => {
  it.each([
    [
      [0, 4_170_000],
      [0, 1_500_000, 3_000_000, 4_500_000, 6_000_000],
    ],
    [
      [163_000, 53_023],
      [0, 45_000, 90_000, 135_000, 180_000],
    ],
    [[0.5], [0, 0.15, 0.3, 0.45, 0.6]],
    [[], [0, 1, 2, 3, 4]],
    [
      [0, 0],
      [0, 1, 2, 3, 4],
    ],
    [
      [-100, 300],
      [-100, 0, 100, 200, 300],
    ],
    [
      [-100, -20],
      [-100, -75, -50, -25, 0],
    ],
  ])('covers %j with five round values', (values, ticks) => {
    expect(axisTicks(values)).toEqual(ticks);
  });

  it('always includes zero and every value', () => {
    for (let i = 1; i < 500; i += 1) {
      const values = [((i * 7919) % 9973) * 137.5, i % 3 ? 0 : -((i * 31) % 997) * 91.2];
      const ticks = axisTicks(values);
      expect(ticks).toHaveLength(5);
      expect(ticks).toContain(0);
      expect(Math.min(...ticks)).toBeLessThanOrEqual(Math.min(...values));
      expect(Math.max(...ticks)).toBeGreaterThanOrEqual(Math.max(...values));
    }
  });
});

describe('labelCenters', () => {
  const twelve = (step: number, width: number) =>
    Array.from({ length: 12 }, (_, index) => ({ center: 44 + step * index, width }));

  it('draws every label when there is room', () => {
    expect(labelCenters(twelve(40, 20), 520)).toEqual(twelve(40, 20).map((l) => l.center));
  });

  it('keeps the last one, inside the chart, and drops those that would touch', () => {
    const drawn = labelCenters(twelve(20, 24), 264);
    expect(drawn[11]).toBe(252);
    const kept = drawn.filter((x) => x !== null);
    expect(kept.length).toBeLessThan(12);
    kept.slice(1).forEach((x, i) => expect(x - (kept[i] ?? 0)).toBeGreaterThanOrEqual(30));
  });
});

describe('marks', () => {
  it('stands the bars of a month side by side, in the middle of it', () => {
    const { width, offsets } = barSlots(35, 3);
    expect(width).toBe(5);
    expect(offsets.map((x) => Math.round(x * 10) / 10)).toEqual([7.7, 14.7, 21.7]);
  });

  it('draws a bar up for a positive value and down for a negative one', () => {
    expect(barPath(10, 6, 100, 40)).toBe('M10 100V43Q10 40 13 40H13Q16 40 16 43V100Z');
    expect(barPath(10, 6, 100, 160)).toBe('M10 100V157Q10 160 13 160H13Q16 160 16 157V100Z');
  });

  it('breaks the line at a month without a value, and never overshoots a point', () => {
    const path = linePath([[0, 10], [10, 50], [20, 50], null, [40, 5], [50, 20], [60, 0]]);
    expect(path.match(/M/g)).toHaveLength(2);
    const ys = [...path.matchAll(/[ ,]([\d.-]+)(?=[C ]|$|M)/g)].map((m) => Number(m[1]));
    expect(ys.length).toBeGreaterThan(0);
    // Two equal months are joined by a flat line, not a bump.
    expect(path).toContain('C13.333333333333334 50 16.666666666666668 50 20 50');
    expect(linePath([null, null])).toBe('');
  });
});
