import { linePath } from './chart-geometry';
import { MonthChart } from './month-chart';

/** The lines of the Commission chart. Texts and number formats come from the caller. */
export function CommissionLines({
  points,
  currentLabel,
  previousLabel,
  labelledBy,
  axisLabel,
  tooltipValue,
}: {
  points: { label: string; current: number | null; previous: number }[];
  currentLabel: string;
  previousLabel: string;
  labelledBy: string;
  axisLabel: (value: number) => string;
  tooltipValue: (value: number | null) => string;
}) {
  const series = [
    {
      key: 'current',
      label: currentLabel,
      values: points.map((point) => point.current),
      dot: 'bg-[var(--dash-chart-line)]',
      line: 'stroke-[var(--dash-chart-line)]',
      fill: 'fill-[var(--dash-chart-line)]',
      dashes: undefined,
    },
    {
      key: 'previous',
      label: previousLabel,
      values: points.map((point) => point.previous),
      dot: 'bg-[var(--dash-chart-line-previous)]',
      line: 'stroke-[var(--dash-chart-line-previous)]',
      fill: 'fill-[var(--dash-chart-line-previous)]',
      dashes: '4 3',
    },
  ];
  return (
    <MonthChart
      layout="edges"
      labels={points.map((point) => point.label)}
      series={series}
      labelledBy={labelledBy}
      axisLabel={axisLabel}
      tooltipValue={tooltipValue}
    >
      {({ xs, y, top, bottom, active }) => (
        <>
          {active !== null ? (
            <line
              x1={xs[active]}
              x2={xs[active]}
              y1={top}
              y2={bottom}
              className="stroke-[var(--dash-border)]"
            />
          ) : null}
          {series.map((s) => (
            <path
              key={s.key}
              d={linePath(
                s.values.map((value, i) => (value === null ? null : [xs[i] ?? 0, y(value)])),
              )}
              fill="none"
              strokeWidth={2}
              strokeDasharray={s.dashes}
              className={s.line}
            />
          ))}
          {active !== null
            ? series.map((s) => {
                const value = s.values[active] ?? null;
                return value === null ? null : (
                  <circle
                    key={s.key}
                    cx={xs[active]}
                    cy={y(value)}
                    r={4}
                    strokeWidth={2}
                    className={`stroke-[var(--dash-surface)] ${s.fill}`}
                  />
                );
              })
            : null}
        </>
      )}
    </MonthChart>
  );
}
