import type { ReactNode } from 'react';
import { cn } from '@/core/ui/cn';

/**
 * One figure of the Key Information and Credit Total panels: icon, label, amount. The list around
 * it has two columns: a row takes both, and `half` puts two figures side by side, without the
 * icon and a little smaller, so crores fit whole. That keeps the panels as low as they were on a laptop screen.
 */
export function InfoRow({
  icon,
  tone,
  label,
  period,
  value,
  alert,
  half = false,
}: {
  icon: ReactNode;
  tone: 'green' | 'blue' | 'red';
  label: string;
  /** Short period tag shown next to the label, e.g. "(This FY)"; omit when none. */
  period?: string;
  value: string | undefined;
  /** Accessible text for a red warning dot; omit for none. */
  alert?: string;
  half?: boolean;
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
        'dash-box flex min-w-0 items-center gap-2 rounded-lg p-1',
        half ? 'relative px-1.5' : 'col-span-2',
        surface,
      )}
    >
      {!half && (
        <span
          aria-hidden
          className={cn(
            'dash-badge inline-flex size-8 shrink-0 items-center justify-center rounded-lg',
            box,
          )}
        >
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <p className="flex min-w-0 items-baseline gap-1 truncate text-xs text-[var(--dash-fg-muted)]">
          <span className="truncate">{label}</span>
          {period && <span className="shrink-0 text-[11px] opacity-80">{period}</span>}
        </p>
        <p
          className={cn(
            'truncate font-bold tabular-nums',
            half ? 'text-sm' : 'text-base',
            tone === 'red' ? 'text-[var(--dash-due-fg)]' : 'text-[var(--dash-fg)]',
          )}
        >
          {value ?? '—'}
        </p>
      </div>
      {alert && (
        <span
          role="img"
          aria-label={alert}
          title={alert}
          className={cn(
            'shrink-0 rounded-full bg-[var(--dash-danger)] ring-2 ring-[var(--dash-danger-soft)]',
            // Beside the label when there is no room beside the amount.
            half ? 'absolute top-2 right-2 size-2.5' : 'ml-auto size-3',
          )}
        />
      )}
    </li>
  );
}
