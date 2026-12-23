import type { ReactNode } from 'react';

/**
 * One table look for every list in the app: a tinted, full-contrast header row
 * (`bg-tint-sky`/`text-fg`, contrast-checked in `dash-contrast.test.ts`) so the column headings
 * read apart from the data rows at a glance, and every cell left-aligned so the row scans evenly
 * (a numeric column that still needs the end, such as a row-actions column, adds its own
 * `text-right`).
 */
export const table = {
  wrap: 'overflow-x-auto rounded-card border border-border bg-surface shadow-sm',
  table: 'w-full text-left text-sm',
  head: 'border-b border-border bg-tint-sky text-fg',
  th: 'px-3 py-3 text-left font-semibold',
  row: 'border-b border-border last:border-0 hover:bg-surface-muted',
  td: 'px-4 py-3 text-left',
};

/** Filters on the left, the page's one "add" action on the right. */
export function FilterBar({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-card border border-border bg-surface p-3 shadow-sm sm:p-4">
      <div className="flex min-w-0 flex-wrap items-end gap-3">{children}</div>
      {action}
    </div>
  );
}
