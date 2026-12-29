import type { ReactNode } from 'react';

/**
 * One table look for every list in the app: a tinted, full-contrast header row
 * (`bg-tint-sky`/`text-fg`, contrast-checked in `dash-contrast.test.ts`) so the column headings
 * read apart from the data rows at a glance, and every cell left-aligned so the row scans evenly
 * (a numeric column that still needs the end, such as a row-actions column, adds its own
 * `text-right`).
 */
export const table = {
  wrap: 'relative overflow-x-auto rounded-card border border-border bg-surface shadow-sm',
  table: 'w-full text-left text-sm',
  head: 'border-b border-border bg-tint-sky text-fg',
  th: 'px-3 py-3 text-left font-semibold',
  row: 'border-b border-border last:border-0 hover:bg-surface-muted',
  td: 'px-4 py-3 text-left',
};

/** Filters on the left, the page's buttons (print, "add") together on the right of the same line. */
export function FilterBar({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-1.5 rounded-card border border-border bg-surface p-1.5 shadow-sm sm:p-2">
      <div className="flex min-w-0 flex-wrap items-end gap-1.5">{children}</div>
      {action ? (
        <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center gap-1.5">
          {action}
        </div>
      ) : null}
    </div>
  );
}
