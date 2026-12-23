'use client';

import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { ApiError } from '@/core/api/errors';
import { useFormat } from '@/core/i18n/use-format';
import { fiscalMonthKeys, fiscalYearOf } from '../fiscal-period';
import { monthKeyOf } from './periods';
import { useDashboardCommissionSeries } from './api';
import type { CommissionSeriesResponse } from './types';
import { Info, TrendingUp } from 'lucide-react';

/** Takes the place of the lines while recharts loads, so the box keeps its size. */
function ChartPlaceholder() {
  return <div className="h-full animate-pulse rounded bg-[var(--dash-border)]" />;
}

// recharts loads after the panel itself, which (title, note) paints with the first HTML.
const CommissionLines = dynamic(() => import('./commission-lines').then((m) => m.CommissionLines), {
  ssr: false,
  loading: ChartPlaceholder,
});

/**
 * The commission chart's twelve points, July to June: this fiscal year's months that have started
 * (later ones are `null`, no line is drawn) against the same month of the fiscal year before.
 * Numbers here are only drawn, never added up.
 */
export function commissionChartPoints(
  today: string,
  current: CommissionSeriesResponse | undefined,
  previous: CommissionSeriesResponse | undefined,
  monthLabel: (key: string) => string,
): { key: string; label: string; current: number | null; previous: number }[] {
  const fiscalYear = fiscalYearOf(today);
  const currentKey = monthKeyOf(today);
  const byMonth = (data: CommissionSeriesResponse | undefined) =>
    new Map((data?.months ?? []).map((row) => [row.month, row.received]));
  const thisYear = byMonth(current);
  const lastYear = byMonth(previous);
  const previousKeys = fiscalMonthKeys(fiscalYear - 1);
  return fiscalMonthKeys(fiscalYear).map((key, index) => ({
    key,
    label: monthLabel(key),
    current: key <= currentKey ? Number(thisYear.get(key) ?? '0') : null,
    previous: Number(lastYear.get(previousKeys[index] ?? '') ?? '0'),
  }));
}

/**
 * Commission Overview, owner-only. Commission received (what the owner recorded) is shown by
 * month, July to June: this fiscal year against the one before.
 */
export function CommissionPanel({
  slug,
  businessId,
  today,
}: {
  slug: string;
  businessId: string;
  today: string;
}) {
  const t = useTranslations('dealership.dashboard');
  const format = useFormat();
  const fiscalYear = fiscalYearOf(today);
  const thisFy = useDashboardCommissionSeries(slug, businessId, fiscalYear);
  const lastFy = useDashboardCommissionSeries(slug, businessId, fiscalYear - 1);

  const chart = commissionChartPoints(today, thisFy.data, lastFy.data, (key) =>
    format.date(`${key}-01`, { month: 'short' }),
  );

  if (thisFy.error instanceof ApiError && thisFy.error.status === 403) return null;

  return (
    <section
      aria-labelledby="dash-commission"
      className="flex min-h-0 min-w-0 flex-col gap-1 overflow-y-auto rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-1.5 shadow-[var(--dash-shadow)] lg:h-full"
    >
      <h2
        id="dash-commission"
        className="flex items-center gap-1.5 text-sm font-semibold text-[var(--dash-fg)]"
      >
        <TrendingUp aria-hidden className="size-4 text-[var(--dash-primary)]" />
        {t('commission.title')}
      </h2>
      <div className="flex min-h-0 flex-1 flex-col gap-1">
        <div className="h-[220px] min-h-0 min-w-0 lg:h-auto lg:flex-1">
          {thisFy.isPending || lastFy.isPending ? (
            <ChartPlaceholder />
          ) : (
            <CommissionLines
              points={chart}
              currentLabel={t('commission.thisFiscalYearLegend')}
              previousLabel={t('commission.lastFiscalYearLegend')}
              axisLabel={(value) =>
                format.number(value, { notation: 'compact', maximumFractionDigits: 1 })
              }
              tooltipValue={(value) =>
                value === null || value === undefined ? '—' : format.money(String(value))
              }
            />
          )}
        </div>
      </div>
      <p className="mt-auto flex shrink-0 items-center gap-1 text-[11px] text-[var(--dash-fg-muted)]">
        <Info aria-hidden className="size-3.5 shrink-0" />
        {t('commission.basisNote')}
      </p>
    </section>
  );
}
