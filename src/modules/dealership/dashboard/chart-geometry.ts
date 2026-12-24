/**
 * The arithmetic of the two dashboard charts (`month-chart.tsx`). It only places marks on the
 * screen; no amount shown to anyone comes from here.
 */

const TICKS = 5;

/** Drops the noise of binary fractions (0.15000000000000002). */
const clean = (value: number) => Number(value.toPrecision(12));

/**
 * Five round values that cover zero and every given value, lowest first. The step is a multiple
 * of 5% of its order of magnitude (of 10% below ten).
 */
export function axisTicks(values: readonly number[]): number[] {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  if (min === max) return [0, 1, 2, 3, 4];
  const rough = clean((max - min) / (TICKS - 1));
  const digits = Math.floor(clean(Math.log10(rough))) + 1;
  const unit = clean(10 ** digits * (digits === 1 ? 0.1 : 0.05));
  let step = clean(Math.ceil(clean(rough / unit)) * unit);
  const below = () => Math.ceil(clean(-min / step));
  const above = () => Math.ceil(clean(max / step));
  while (below() + above() + 1 > TICKS) step = clean(step + unit);
  const first = max > 0 ? -below() : 1 - TICKS;
  return Array.from({ length: TICKS }, (_, index) => clean((first + index) * step));
}

/**
 * Where to draw each label of the horizontal axis, `null` for one that does not fit: the last is
 * always drawn, then each from the start that keeps `gap` pixels from its neighbours. A label that
 * would be cut off at either end moves inside `0…right`.
 */
export function labelCenters(
  labels: readonly { center: number; width: number }[],
  right: number,
  gap = 6,
): (number | null)[] {
  const inside = labels.map(({ center, width }) =>
    Math.max(width / 2, Math.min(center, right - width / 2)),
  );
  const last = labels.length - 1;
  let from = 0;
  const to = (inside[last] ?? right) - (labels[last]?.width ?? 0) / 2 - gap;
  return labels.map(({ width }, index) => {
    const center = inside[index] ?? 0;
    if (index === last) return center;
    if (center - width / 2 < from || center + width / 2 > to) return null;
    from = center + width / 2 + gap;
    return center;
  });
}

/** Where `count` bars stand inside one month's band: the offset of each and their width. */
export function barSlots(band: number, count: number): { width: number; offsets: number[] } {
  const side = band * 0.22;
  const room = band - 2 * side;
  const gap = room - (count - 1) * 2 > 0 ? 2 : 0;
  const exact = (room - (count - 1) * gap) / count;
  const width = exact > 1 ? Math.floor(exact) : exact;
  return { width, offsets: Array.from({ length: count }, (_, i) => side + (width + gap) * i) };
}

/** A bar from the zero line to its value, the value's end rounded. */
export function barPath(x: number, width: number, zero: number, value: number): string {
  const height = Math.abs(zero - value);
  const r = Math.min(3, width / 2, height / 2);
  const inward = value < zero ? r : -r;
  return (
    `M${x} ${zero}V${value + inward}Q${x} ${value} ${x + r} ${value}` +
    `H${x + width - r}Q${x + width} ${value} ${x + width} ${value + inward}V${zero}Z`
  );
}

type Point = readonly [x: number, y: number];

/** A smooth line through the points that never rises above or falls below them (Steffen, 1990). */
function smooth(points: readonly Point[]): string {
  const [start] = points;
  if (!start) return '';
  const at = (index: number) => points[index] as Point;
  const slope = (i: number) => (at(i + 1)[1] - at(i)[1]) / (at(i + 1)[0] - at(i)[0]);
  const last = points.length - 1;
  const inner = (i: number) => {
    const [h0, h1] = [at(i)[0] - at(i - 1)[0], at(i + 1)[0] - at(i)[0]];
    const [s0, s1] = [slope(i - 1), slope(i)];
    const p = (s0 * h1 + s1 * h0) / (h0 + h1);
    return (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), Math.abs(p) / 2);
  };
  const tangents = points.map((_, i) => (i === 0 || i === last ? 0 : inner(i)));
  if (last === 1) tangents.fill(slope(0));
  else if (last > 1) {
    tangents[0] = (3 * slope(0) - (tangents[1] ?? 0)) / 2;
    tangents[last] = (3 * slope(last - 1) - (tangents[last - 1] ?? 0)) / 2;
  }
  let path = `M${start[0]} ${start[1]}`;
  for (let i = 0; i < last; i += 1) {
    const third = (at(i + 1)[0] - at(i)[0]) / 3;
    const y1 = at(i)[1] + third * (tangents[i] ?? 0);
    const y2 = at(i + 1)[1] - third * (tangents[i + 1] ?? 0);
    path += `C${at(i)[0] + third} ${y1} ${at(i + 1)[0] - third} ${y2} ${at(i + 1)[0]} ${at(i + 1)[1]}`;
  }
  return path;
}

/** The line of one series; a month without a value leaves a gap. */
export function linePath(points: readonly (Point | null)[]): string {
  const runs: Point[][] = [[]];
  for (const point of points) {
    if (point) runs[runs.length - 1]?.push(point);
    else runs.push([]);
  }
  return runs.map(smooth).join('');
}
