'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

/**
 * The lines of the Commission chart, alone in a file so recharts is loaded only here (dynamic
 * import in `commission-panel.tsx`). Texts and number formats come from the caller.
 */
export function CommissionLines({
  points,
  currentLabel,
  previousLabel,
  axisLabel,
  tooltipValue,
}: {
  points: { key: string; label: string; current: number | null; previous: number }[];
  currentLabel: string;
  previousLabel: string;
  axisLabel: (value: number) => string;
  tooltipValue: (value: unknown) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={points} margin={{ top: 4, right: 6, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--dash-border)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          minTickGap={6}
          tick={{ fontSize: 11, fill: 'var(--dash-fg-muted)' }}
        />
        <YAxis
          width={44}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: 'var(--dash-fg-muted)' }}
          tickFormatter={axisLabel}
        />
        <Tooltip
          formatter={(value, name) => [
            tooltipValue(value),
            name === 'current' ? currentLabel : previousLabel,
          ]}
        />
        <Line
          type="monotone"
          dataKey="current"
          name="current"
          dot={false}
          strokeWidth={2}
          className="stroke-[var(--dash-chart-collection)]"
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="previous"
          name="previous"
          dot={false}
          strokeWidth={2}
          strokeDasharray="4 3"
          className="stroke-[var(--dash-chart-purchase)]"
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
