'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/core/ui/cn';

export type TileHue = 'blue' | 'green' | 'purple' | 'orange' | 'pink';

export const HUE: Record<TileHue, { card: string; icon: string }> = {
  blue: {
    card: 'bg-[var(--dash-blue-card-bg)] border-[var(--dash-blue-card-border)]',
    icon: 'bg-[var(--dash-blue-icon-bg)] text-[var(--dash-blue-accent)]',
  },
  green: {
    card: 'bg-[var(--dash-green-card-bg)] border-[var(--dash-green-card-border)]',
    icon: 'bg-[var(--dash-green-icon-bg)] text-[var(--dash-green-accent)]',
  },
  purple: {
    card: 'bg-[var(--dash-purple-card-bg)] border-[var(--dash-purple-card-border)]',
    icon: 'bg-[var(--dash-purple-icon-bg)] text-[var(--dash-purple-accent)]',
  },
  orange: {
    card: 'bg-[var(--dash-orange-card-bg)] border-[var(--dash-orange-card-border)]',
    icon: 'bg-[var(--dash-orange-icon-bg)] text-[var(--dash-orange-accent)]',
  },
  pink: {
    card: 'bg-[var(--dash-pink-card-bg)] border-[var(--dash-pink-card-border)]',
    icon: 'bg-[var(--dash-pink-icon-bg)] text-[var(--dash-pink-accent)]',
  },
};

/**
 * One KPI card: icon and chevron on the sides of a centred title, the figure large and centred
 * beneath it, and the period pills along the bottom.
 *
 * The whole card navigates through an overlay link. The pills sit above that
 * overlay and stop the click themselves, so changing a period never follows the
 * link, and no interactive element is nested inside another.
 */
export function KpiTile({
  hue,
  metric,
  icon,
  title,
  linkLabel,
  href,
  value,
  pills,
  loading = false,
  errorText,
}: {
  hue: TileHue;
  /** Which figure this is; only a hook for a theme that colours cards by figure. */
  metric?: string;
  icon: ReactNode;
  title: string;
  linkLabel: string;
  href: string;
  value: ReactNode;
  pills: ReactNode;
  loading?: boolean;
  errorText?: string;
}) {
  return (
    <article
      data-metric={metric}
      className={cn(
        'dash-tile relative flex min-w-0 flex-col gap-0.5 rounded-card border p-1 xl:p-1.25',
        'transition-shadow hover:shadow-[var(--dash-shadow)]',
        HUE[hue].card,
      )}
    >
      <Link
        href={href}
        prefetch={false}
        aria-label={linkLabel}
        className="absolute inset-0 rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
      />

      {/* Two side cells of the same width, so the title sits in the exact middle of the card. */}
      <div className="dash-tile-head pointer-events-none grid grid-cols-[2rem_minmax(0,1fr)_2rem] items-center gap-2">
        <span
          aria-hidden
          className={cn(
            'dash-disc inline-flex size-8 shrink-0 items-center justify-center rounded-xl',
            HUE[hue].icon,
          )}
        >
          {icon}
        </span>
        <p className="dash-tile-title line-clamp-2 min-w-0 text-center text-[13px] leading-tight font-semibold text-[var(--dash-fg)]">
          {title}
        </p>
        <ChevronRight
          aria-hidden
          className="dash-go size-4 shrink-0 justify-self-end text-[var(--dash-fg-muted)]"
        />
      </div>

      <div className="dash-tile-body pointer-events-none flex min-w-0 flex-1 items-center justify-center text-center">
        {loading ? (
          // Same height as the figure it stands for (text-xl, leading-tight), so nothing moves.
          <div className="dash-figure-wait h-[1.5625rem] w-28 animate-pulse rounded bg-[var(--dash-border)]" />
        ) : errorText ? (
          <p className="truncate text-sm text-[var(--dash-danger)]">{errorText}</p>
        ) : (
          <p className="dash-figure max-w-full truncate text-xl leading-tight font-bold text-[var(--dash-fg)] tabular-nums">
            {value}
          </p>
        )}
      </div>

      <div className="relative z-10 mt-auto pt-0.5">{pills}</div>
    </article>
  );
}
