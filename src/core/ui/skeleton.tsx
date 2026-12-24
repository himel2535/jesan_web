import { cn } from './cn';

/** Placeholder block shown while loading (never a blank screen, proposal §9.5). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn('animate-pulse rounded-md bg-border motion-reduce:animate-none', className)}
    />
  );
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-hidden className="space-y-2">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-4', i === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

/**
 * One skeleton per page, shaped like the page that follows (CLAUDE.md §9.5): a toolbar and ten
 * rows for a list, a header plus a summary and a table for a detail page, fields and buttons for
 * a form. The route's `loading.tsx` shows no skeleton at all, so these are the only ones on
 * screen — never a skeleton inside a skeleton, and never a blank screen.
 */
export function ListSkeleton({ rows = 10, toolbar = true }: { rows?: number; toolbar?: boolean }) {
  return (
    <div aria-busy="true" className="space-y-2">
      {/* `toolbar={false}`: the page already shows its real filters above the rows. */}
      {toolbar ? (
        <div className="flex flex-wrap gap-1.5">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-10 w-40" />
        </div>
      ) : null}
      <div className="space-y-2 rounded-card border border-border p-1">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    </div>
  );
}

/**
 * A detail page (core/ui/detail-page.tsx): breadcrumb, hero, three key figures and two sections
 * of `lines` rows each.
 */
export function DetailSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-busy="true" className="space-y-2">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-20 w-full rounded-card" />
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-[4.5rem] w-full rounded-card" />
        ))}
      </div>
      <div className="grid gap-2 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, s) => (
          <div key={s} className="space-y-1.5 rounded-card border border-border p-2">
            {Array.from({ length: lines }, (_, i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The form pages: a few fields, a line area and the buttons. */
export function FormSkeleton() {
  return (
    <div aria-busy="true" className="space-y-2.5">
      <div className="space-y-2.5 rounded-card border border-border p-2.5 sm:p-3">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
        <Skeleton className="h-40 w-full" />
      </div>
      <Skeleton className="h-12 w-40" />
    </div>
  );
}
