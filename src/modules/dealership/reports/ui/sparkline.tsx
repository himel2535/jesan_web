import { useId } from 'react';

/**
 * A small trend line with a soft fill, drawn in `currentColor` (the card's hue). A plain SVG, not
 * a chart library: it is a few points with no axes or tooltip, so it costs nothing to load and
 * draws on the server too. The amounts become numbers only to place the points; nothing is added
 * up. Decorative: the figure and "vs last period" beside it carry the meaning.
 */
export function Sparkline({
  values,
  className,
}: {
  values: readonly (string | null | undefined)[];
  className?: string;
}) {
  const gradient = useId();
  const points = values.map((value) => {
    const number = Number(value ?? 0);
    return Number.isFinite(number) ? number : 0;
  });
  if (points.length < 2) return null;
  const max = Math.max(...points);
  const min = Math.min(0, ...points);
  const span = max - min || 1;
  const width = 100;
  const height = 32;
  const step = width / (points.length - 1);
  const xy = points.map(
    (value, index) =>
      [index * step, height - 2 - ((value - min) / span) * (height - 4)] as [number, number],
  );
  const line = xy.map(
    ([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`,
  );
  const area = `${line.join(' ')} L${width} ${height} L0 ${height} Z`;

  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      data-sparkline
    >
      <defs>
        <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradient})`} />
      <path
        d={line.join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
