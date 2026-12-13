'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

interface BarPoint {
  key: string;
  label: string;
  collection: number | null;
  sales: number | null;
  purchase: number | null;
}

/**
 * The bars of the Sales & Collection chart, alone in a file so recharts is loaded only here
 * (dynamic import in `sales-collection-chart.tsx`). Texts and number formats come from the caller.
 */
export function SalesBars({
  points,
  series,
  axisLabel,
  tooltipValue,
}: {
  points: BarPoint[];
  series: { key: string; label: string; className: string }[];
  axisLabel: (value: number) => string;
  tooltipValue: (value: unknown) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={points}
        barGap={2}
        barCategoryGap="22%"
        margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
      >
        <CartesianGrid vertical={false} stroke="var(--dash-border)" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: 'var(--dash-fg-muted)' }}
          interval="preserveStartEnd"
          minTickGap={6}
        />
        <YAxis
          width={44}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: 'var(--dash-fg-muted)' }}
          tickFormatter={axisLabel}
        />
        <Tooltip
          cursor={{ fill: 'var(--dash-border)', opacity: 0.4 }}
          formatter={(value, name) => [
            tooltipValue(value),
            series.find((s) => s.key === name)?.label ?? String(name),
          ]}
        />
        {series.map((s) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.key}
            className={s.className}
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
