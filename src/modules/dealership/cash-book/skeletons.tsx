import { Skeleton } from '@/core/ui/skeleton';

/** Cashbook list page: 4 summary tiles, filter row, method table, day table with 10 rows. */
export function CashBookListSkeleton() {
  return (
    <div aria-busy="true" className="space-y-2">
      {/* 4 summary tiles */}
      <div className="grid grid-cols-1 gap-1 rounded-card border border-border p-1 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[4.5rem] w-full rounded-card" />
        ))}
      </div>
      {/* Filter row: from, to, 2 buttons */}
      <div className="flex flex-wrap gap-1.5">
        <Skeleton className="h-16 w-36" />
        <Skeleton className="h-16 w-36" />
        <Skeleton className="h-10 w-24 self-end" />
        <Skeleton className="h-10 w-24 self-end" />
      </div>
      {/* Method breakdown table */}
      <div className="space-y-0 rounded-card border border-border p-1">
        <Skeleton className="h-9 w-full rounded-t-md" />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="mt-0.5 h-10 w-full" />
        ))}
      </div>
      {/* Day table: header + 10 rows */}
      <div className="space-y-0 rounded-card border border-border p-1">
        <Skeleton className="h-9 w-full rounded-t-md" />
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="mt-0.5 h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

/** Day detail page: back link, 5 tiles, two side-by-side tables (4 rows each). */
export function CashBookDayDetailSkeleton() {
  return (
    <div aria-busy="true" className="space-y-3">
      {/* Back link */}
      <Skeleton className="h-5 w-24" />
      {/* 5 summary tiles */}
      <div className="grid grid-cols-1 gap-1 rounded-card border border-border p-1 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[4.5rem] w-full rounded-card" />
        ))}
      </div>
      {/* Money In / Money Out side by side */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, s) => (
          <div key={s} className="space-y-1.5">
            {/* Section header */}
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="ml-auto h-7 w-24 rounded-full" />
            </div>
            {/* Table: header + 4 rows */}
            <div className="space-y-0 rounded-card border border-border p-1">
              <Skeleton className="h-9 w-full rounded-t-md" />
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="mt-0.5 h-10 w-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
