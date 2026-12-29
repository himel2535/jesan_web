'use client';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/core/ui/cn';

/**
 * The look every Capital & fund page shares: tinted figure cards (the same `--dash-*` hues as
 * the other modules' KPI cards), titled panels and figure lists. The filter card and table style
 * are app-wide now (`@/core/ui/list`), re-exported here so existing imports keep working. No
 * rules and no data here. Colours are contrast-checked in `dash-contrast.test.ts`.
 */
export { FilterBar, table } from '@/core/ui/list';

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
    disc: 'bg-[var(--dash-aqua-icon-bg)] text-[var(--dash-aqua-accent)]',
  },
};

/**
 * The figure cards side by side. `columns` replaces the default of four: name as many as there
 * are cards, so the row is filled edge to edge. It must replace and not add, because two column
 * classes for the same screen size are settled by CSS order, not by which one comes last here.
 */
export function KpiGrid({
  children,
  columns = 'sm:grid-cols-2 lg:grid-cols-4',
}: {
  children: ReactNode;
  columns?: string;
}) {
  // Phones: two by two (an odd last card takes the whole row), unless the caller names its own.
  const phone = /(^|\s)grid-cols-/.test(columns)
    ? undefined
    : 'grid-cols-2 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2';
  return <div className={cn('dash-scope grid gap-1.5', phone, columns)}>{children}</div>;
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
    <article
      className={cn('dash-tile flex min-w-0 flex-col gap-1 rounded-card border p-2', KPI[hue].card)}
    >
      <div className="flex items-center gap-2 sm:gap-2.5">
        <span
          aria-hidden
          className={cn(
            'dash-disc inline-flex size-8 shrink-0 items-center justify-center rounded-full sm:size-9',
            KPI[hue].disc,
          )}
        >
          <Icon className="size-4.5" />
        </span>
        <p className="min-w-0 text-[13px] leading-tight font-semibold text-[var(--dash-fg-muted)]">
          {label}
        </p>
      </div>
      <p className="text-xl leading-tight font-bold [overflow-wrap:anywhere] text-[var(--dash-fg)] tabular-nums sm:text-2xl">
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
        'dash-scope min-w-0 space-y-1.5 rounded-card border p-2 text-[var(--dash-fg)] shadow-[var(--dash-shadow)] sm:p-2.5',
        tinted ? KPI[hue].card : 'border-[var(--dash-border)] bg-[var(--dash-surface)]',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <div className="flex min-w-0 items-start gap-1.5">
          <span
            aria-hidden
            className={cn(
              'dash-disc inline-flex size-9 shrink-0 items-center justify-center rounded-xl',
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
            'flex items-baseline justify-between gap-2 border-b border-[var(--dash-border)] px-1 py-1.25 last:border-0',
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

/**
 * A text-only subheader for a section inside a Panel: stands apart from a FigureList above it or
 * below. Used to group a long list of figures into named sub-blocks (e.g. own funds vs. borrowed
 * funds) without sitting inside a `<dl>`, which an accessibility checker would then refuse.
 */
export function SectionSubheader({ children }: { children: ReactNode }) {
  return (
    <h3 className="mt-2 px-1 pb-0.5 text-xs font-semibold tracking-wide text-[var(--dash-fg-muted)] uppercase first:mt-0">
      {children}
    </h3>
  );
}

/** Money that came in reads green, money that went out amber; the words carry it too. */
export const flowClass = {
  in: 'dash-scope font-semibold text-[var(--dash-success)]',
  out: 'dash-scope font-semibold text-[var(--dash-warning)]',
};
