'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/core/ui/cn';
import { axisTicks, labelCenters } from './chart-geometry';

const LEFT = 44;
const TOP = 4;
const BOTTOM = 30;

export interface ChartSeries {
  key: string;
  label: string;
  /** One value a month; `null` draws nothing. */
  values: readonly (number | null)[];
  /** The colour of the mark beside its name in the tooltip (a background class). */
  dot: string;
}

export interface Plot {
  /** The middle of each month, left to right. */
  xs: number[];
  /** The width of one month. */
  band: number;
  y: (value: number) => number;
  top: number;
  bottom: number;
  /** The month being pointed at, or `null`. */
  active: number | null;
}

/** The width of each label as it is drawn (11px, the page's font). */
function labelWidths(labels: readonly string[], element: Element): number[] {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return labels.map((label) => label.length * 6);
  context.font = `11px ${getComputedStyle(element).fontFamily}`;
  return labels.map((label) => context.measureText(label).width);
}

/**
 * The frame both dashboard charts share: the grid, the two axes and the figures of the month under
 * the pointer (or chosen with the arrow keys). `children` draws the marks. Plain SVG, so the page
 * does not load a chart library (~136 kB) for two small charts.
 */
export function MonthChart({
  labels,
  series,
  labelledBy,
  layout,
  axisLabel,
  tooltipValue,
  children,
}: {
  labels: readonly string[];
  series: readonly ChartSeries[];
  /** The id of the heading that names the chart. */
  labelledBy: string;
  /** `bands`: each month has its own column. `edges`: the first and last month touch the sides. */
  layout: 'bands' | 'edges';
  axisLabel: (value: number) => string;
  tooltipValue: (value: number | null) => string;
  children: (plot: Plot) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [widths, setWidths] = useState<number[]>([]);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const text = labels.join('\n');
  useEffect(() => {
    let current = true;
    const measure = () => {
      if (current && box.current) setWidths(labelWidths(text.split('\n'), box.current));
    };
    // Again once the page's own font has arrived: it is wider or narrower than the stand-in.
    void Promise.resolve(document.fonts?.ready).then(measure);
    return () => {
      current = false;
    };
  }, [text]);

  const right = size.width - (layout === 'bands' ? 4 : 6);
  const bottom = size.height - BOTTOM;
  const ready = right > LEFT && bottom > TOP && labels.length > 1;

  const count = labels.length;
  const band = (right - LEFT) / (layout === 'bands' ? count : count - 1);
  const xs = labels.map((_, index) => LEFT + band * (index + (layout === 'bands' ? 0.5 : 0)));
  const ticks = axisTicks(series.flatMap((s) => s.values.filter((v) => v !== null)));
  const low = ticks[0] ?? 0;
  const high = ticks[ticks.length - 1] ?? 1;
  const y = (value: number) => bottom - ((value - low) / (high - low)) * (bottom - TOP);
  const labelXs = labelCenters(
    xs.map((center, index) => ({ center, width: widths[index] ?? 0 })),
    size.width,
  );

  const pointAt = (clientX: number, clientY: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const x = clientX - rect.left;
    const inside = x >= LEFT && x <= right && clientY - rect.top >= TOP;
    const index = Math.round((x - (xs[0] ?? 0)) / band);
    setActive(
      inside && clientY - rect.top <= bottom ? Math.min(count - 1, Math.max(0, index)) : null,
    );
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (event.key === 'Escape') setActive(null);
    if (!move) return;
    event.preventDefault();
    setActive((index) => Math.min(count - 1, Math.max(0, (index ?? 0) + move)));
  };

  const at = active !== null && active < count ? active : null;
  const x = at === null ? 0 : (xs[at] ?? 0);

  return (
    <div ref={box} className="relative h-full w-full">
      {ready ? (
        <svg
          data-chart
          role="application"
          aria-labelledby={labelledBy}
          tabIndex={0}
          width={size.width}
          height={size.height}
          className="absolute inset-0 text-[11px]"
          onMouseMove={(event) => pointAt(event.clientX, event.clientY)}
          onMouseLeave={() => setActive(null)}
          onTouchMove={(event) => {
            const touch = event.touches[0];
            if (touch) pointAt(touch.clientX, touch.clientY);
          }}
          onFocus={(event) => {
            if (event.currentTarget.matches(':focus-visible')) setActive((index) => index ?? 0);
          }}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {ticks.map((tick) => (
            <line
              key={tick}
              x1={LEFT}
              x2={right}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-[var(--dash-border)]"
            />
          ))}
          {children({ xs, band, y, top: TOP, bottom, active: at })}
          <g className="fill-[var(--dash-fg-muted)]">
            {labels.map((label, index) =>
              labelXs[index] != null ? (
                <text key={index} x={labelXs[index]} y={bottom + 8} dy="0.71em" textAnchor="middle">
                  {label}
                </text>
              ) : null,
            )}
            {ticks.map((tick) => (
              <text key={tick} x={LEFT - 8} y={Math.max(8, y(tick))} dy="0.355em" textAnchor="end">
                {axisLabel(tick)}
              </text>
            ))}
          </g>
        </svg>
      ) : null}
      {/* Always in the page, so a screen reader hears the month chosen with the arrow keys. */}
      <div
        role="status"
        className="pointer-events-none absolute top-1 left-0 z-10"
        // Beside the month, on the side with more room, and never outside the chart.
        style={{
          transform:
            x > size.width / 2
              ? `translateX(max(0px, calc(${x - 10}px - 100%)))`
              : `translateX(min(${x + 10}px, calc(${size.width}px - 100%)))`,
        }}
      >
        {ready && at !== null ? (
          <div className="rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface)] p-2 text-xs whitespace-nowrap text-[var(--dash-fg)] shadow-[var(--dash-shadow)]">
            <p className="font-semibold">{labels[at]}</p>
            <ul>
              {series.map((s) => (
                <li key={s.key} className="mt-1 flex items-center gap-1.5">
                  <span aria-hidden className={cn('size-2 shrink-0 rounded-full', s.dot)} />
                  <span className="text-[var(--dash-fg-muted)]">{s.label}</span>
                  <span className="ml-auto pl-2 font-medium">
                    {tooltipValue(s.values[at] ?? null)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
