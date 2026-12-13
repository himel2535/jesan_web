/**
 * What the dashboard looks like before its figures arrive: the same grid and panel sizes as
 * `DashboardView`, with pulsing blocks in place of the figures, so nothing moves when they appear.
 * Server-renderable (no hooks, no text).
 */
const PANEL =
  'min-h-[220px] animate-pulse rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] lg:min-h-0';

export function DashboardSkeleton() {
  return (
    <div
      aria-busy="true"
      className="dash-scope flex flex-col gap-[5px] lg:grid lg:max-h-[calc(100dvh-5.5rem)] lg:min-h-0 lg:grid-rows-[auto_minmax(180px,1fr)_minmax(180px,1.05fr)] lg:overflow-y-auto"
    >
      <div className="h-[357px] animate-pulse rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)]" />
      <div className="grid min-h-0 gap-[5px] lg:grid-cols-12">
        <div className={`${PANEL} lg:col-span-5`} />
        <div className={`${PANEL} lg:col-span-4`} />
        <div className={`${PANEL} lg:col-span-3`} />
      </div>
      <div className="grid min-h-0 min-w-0 gap-[5px] lg:grid-cols-12">
        <div className={`${PANEL} lg:col-span-6`} />
        <div className={`${PANEL} lg:col-span-3`} />
        <div className={`${PANEL} lg:col-span-3`} />
      </div>
    </div>
  );
}
