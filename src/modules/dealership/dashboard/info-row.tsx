import type { ReactNode } from 'react';
import { cn } from '@/core/ui/cn';

/**
 * One figure of the Key Information and Credit Total panels, on one low line of its own: icon and
 * label at the start, the amount at the end. The owner asked for one figure to a line and no
 * scrolling, so the line is low; the label gives way first, the amount is never cut.
 */
export function InfoRow({
  icon,
  tone,
  label,
  period,
  value,
  loading = false,
  alert,
}: {
  icon: ReactNode;
  tone: 'green' | 'blue' | 'red';
  label: string;
  /** Short period tag shown next to the label, e.g. "(This FY)"; omit when none. */
  period?: string;
  value: string | undefined;
  loading?: boolean;
  /** Accessible text for a red warning dot; omit for none. */
  alert?: string;
}) {
  const box = {
    green: 'bg-[var(--dash-green-badge-bg)] text-[var(--dash-green-badge-fg)]',
    blue: 'bg-[var(--dash-blue-badge-bg)] text-[var(--dash-blue-badge-fg)]',
    red: 'bg-[var(--dash-danger-badge-bg)] text-[var(--dash-danger-badge-fg)]',
  }[tone];
  const surface = {
    green: 'bg-[var(--dash-green-box-bg)]',
    blue: 'bg-[var(--dash-blue-box-bg)]',
    red: 'bg-[var(--dash-danger-soft)]',
  }[tone];
  return (
    <li
      data-tone={tone}
      className={cn(
        'dash-box flex min-w-0 items-center gap-2 rounded-lg py-[3px] pr-2 pl-1 lg:max-h-11 lg:flex-1',
        surface,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'dash-badge inline-flex size-6 shrink-0 items-center justify-center rounded-md',
          box,
        )}
      >
        {icon}
      </span>
      <p className="flex min-w-0 flex-1 items-center gap-1 text-xs text-[var(--dash-fg-muted)]">
        <span className="truncate">{label}</span>
        {period && <span className="shrink-0 text-[11px] opacity-80">{period}</span>}
        {alert && (
          <span
            role="img"
            aria-label={alert}
            title={alert}
            className="ml-1 size-2.5 shrink-0 rounded-full bg-[var(--dash-danger)] ring-2 ring-[var(--dash-danger-soft)]"
          />
        )}
      </p>
      {loading ? (
        <div className="h-4 w-16 shrink-0 animate-pulse rounded bg-[var(--dash-border)]" />
      ) : (
        <p
          className={cn(
            'shrink-0 text-sm font-bold tabular-nums',
            tone === 'red' ? 'text-[var(--dash-due-fg)]' : 'text-[var(--dash-fg)]',
          )}
        >
          {value ?? '—'}
        </p>
      )}
    </li>
  );
}
