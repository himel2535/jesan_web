import { barPath, barSlots } from './chart-geometry';
import { MonthChart, type ChartSeries } from './month-chart';

/** The bars of the Sales & Collection chart. Texts and number formats come from the caller. */
export function SalesBars({
  labels,
  series,
  labelledBy,
  axisLabel,
  tooltipValue,
}: {
  labels: string[];
  series: (ChartSeries & { className: string })[];
  labelledBy: string;
  axisLabel: (value: number) => string;
  tooltipValue: (value: number | null) => string;
}) {
  return (
    <MonthChart
      layout="bands"
      labels={labels}
      series={series}
      labelledBy={labelledBy}
      axisLabel={axisLabel}
      tooltipValue={tooltipValue}
    >
      {({ xs, band, y, top, bottom, active }) => {
        const slots = barSlots(band, series.length);
        return (
          <>
            {active !== null ? (
              <rect
                x={(xs[active] ?? 0) - band / 2}
                y={top}
                width={band}
                height={bottom - top}
                className="fill-[var(--dash-border)] opacity-40"
              />
            ) : null}
            {series.map((s, position) => (
              <g key={s.key} className={s.className}>
                {s.values.map((value, index) =>
                  value ? (
                    <path
                      key={index}
                      d={barPath(
                        (xs[index] ?? 0) - band / 2 + (slots.offsets[position] ?? 0),
                        slots.width,
                        y(0),
                        y(value),
                      )}
                    />
                  ) : null,
                )}
              </g>
            ))}
          </>
        );
      }}
    </MonthChart>
  );
}
