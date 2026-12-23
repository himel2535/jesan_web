'use client';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/core/ui/cn';

/**
 * The look every Capital & fund page shares: tinted figure cards (the same `--dash-*` hues as
 * the other modules' KPI cards), titled panels, one filter card and one table style. No rules
 * and no data here. Colours are contrast-checked in `dash-contrast.test.ts`.
 */

export type CapitalHue = 'blue' | 'green' | 'purple' | 'orange' | 'teal';

const KPI: Record<CapitalHue, { card: string; disc: string }> = {
  blue: {
    card: 'border-[var(--dash-blue-card-border)] bg-[var(--dash-blue-card-bg)]',
    disc: 'bg-[var(--dash-blue-icon-bg)] text-[var(--dash-blue-accent)]',
  },
  green: {
    card: 'border-[var(--dash-green-card-border)] bg-[var(--dash-green-card-bg)]',
    disc: 'bg-[var(--dash-green-icon-bg)] text-[var(--dash-green-accent)]',
  },
  purple: {
    card: 'border-[var(--dash-purple-card-border)] bg-[var(--dash-purple-card-bg)]',
    disc: 'bg-[var(--dash-purple-icon-bg)] text-[var(--dash-purple-accent)]',
  },
  orange: {
    card: 'border-[var(--dash-orange-card-border)] bg-[var(--dash-orange-card-bg)]',
    disc: 'bg-[var(--dash-orange-icon-bg)] text-[var(--dash-orange-accent)]',
  },
  teal: {
    card: 'border-[var(--dash-aqua-card-border)] bg-[var(--dash-aqua-card-bg)]',
    disc: 'bg-[var(--dash-aqua-icon-bg)] text-[var(--dash-icon-fg)]',
  },
};

export function KpiGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('dash-scope grid gap-3 sm:grid-cols-2 lg:grid-cols-4', className)}>
      {children}
    </div>
  );
}

/** One figure: round icon and label on top, the amount large, a short line under it. */
export function KpiStat({
  hue,
  icon: Icon,
  label,
  value,
  note,
}: {
  hue: CapitalHue;
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <article className={cn('flex min-w-0 flex-col gap-2 rounded-card border p-4', KPI[hue].card)}>
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className={cn(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-full',
            KPI[hue].disc,
          )}
        >
          <Icon className="size-4.5" />
        </span>
        <p className="min-w-0 text-[13px] leading-tight font-semibold text-[var(--dash-fg-muted)]">
          {label}
        </p>
      </div>
      <p className="text-2xl leading-tight font-bold [overflow-wrap:anywhere] text-[var(--dash-fg)] tabular-nums">
        {value}
      </p>
      {note ? <p className="text-xs text-[var(--dash-fg-muted)]">{note}</p> : null}
    </article>
  );
}

export function Panel({
  icon: Icon,
  hue = 'blue',
  title,
  note,
  tinted = false,
  action,
  children,
}: {
  icon: LucideIcon;
  hue?: CapitalHue;
  title: string;
  note?: ReactNode;
  /** The whole card takes the hue, for a part that stands apart from the figures. */
  tinted?: boolean;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      className={cn(
        'dash-scope min-w-0 space-y-3 rounded-card border p-4 text-[var(--dash-fg)] shadow-[var(--dash-shadow)] sm:p-5',
        tinted ? KPI[hue].card : 'border-[var(--dash-border)] bg-[var(--dash-surface)]',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden
            className={cn(
              'inline-flex size-9 shrink-0 items-center justify-center rounded-xl',
              KPI[hue].disc,
            )}
          >
            <Icon className="size-4.5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base leading-9 font-semibold">{title}</h2>
            {note ? <p className="text-sm text-[var(--dash-fg-muted)]">{note}</p> : null}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export interface FigureRow {
  label: string;
  value: ReactNode;
  /** The sum row: highlighted. */
  total?: boolean;
  note?: string;
}

export function FigureList({ rows }: { rows: FigureRow[] }) {
  return (
    <dl className="text-sm">
      {rows.map((row) => (
        <div
          key={row.label}
          className={cn(
            'flex items-baseline justify-between gap-4 border-b border-[var(--dash-border)] px-2 py-2.5 last:border-0',
            row.total &&
              'mt-1 rounded-lg border-0 bg-[var(--dash-blue-card-bg)] text-base font-bold',
          )}
        >
          <dt className="min-w-0">
            {row.label}
            {row.note ? (
              <span className="block text-xs font-normal text-[var(--dash-fg-muted)]">
                {row.note}
              </span>
            ) : null}
          </dt>
          <dd className="shrink-0 font-medium tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Filters on the left, the page's one "add" action on the right. */
export function FilterBar({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-card border border-border bg-surface p-3 shadow-sm sm:p-4">
      <div className="flex min-w-0 flex-wrap items-end gap-3">{children}</div>
      {action}
    </div>
  );
}

export const table = {
  wrap: 'overflow-x-auto rounded-card border border-border bg-surface shadow-sm',
  table: 'w-full text-left text-sm',
  /** A tinted, full-contrast header row (bg-tint-sky/text-fg) so it reads apart from the data
   * rows below it at a glance (contrast-checked in `dash-contrast.test.ts`). */
  head: 'border-b border-border bg-tint-sky text-fg',
  th: 'px-3 py-3 text-left font-semibold',
  row: 'border-b border-border last:border-0 hover:bg-surface-muted',
  td: 'px-4 py-3 text-left',
};

/** Money that came in reads green, money that went out amber; the words carry it too. */
export const flowClass = {
  in: 'dash-scope font-semibold text-[var(--dash-success)]',
  out: 'dash-scope font-semibold text-[var(--dash-warning)]',
};
