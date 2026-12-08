'use client';

import { useTranslations } from 'next-intl';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ApiError } from '@/core/api/errors';
import { useFormat } from '@/core/i18n/use-format';
import { fiscalMonthKeys, fiscalYearOf } from '../fiscal-period';
import { monthKeyOf } from './periods';
import { useDashboardCommissionSeries } from './api';
import type { CommissionSeriesResponse } from './types';
import { Info } from 'lucide-react';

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
      className="flex min-h-0 min-w-0 flex-col gap-2 overflow-y-auto rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-3 shadow-[var(--dash-shadow)] lg:h-full"
    >
      <h2 id="dash-commission" className="text-sm font-semibold text-[var(--dash-fg)]">
        {t('commission.title')}
      </h2>
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <div className="h-[220px] min-h-0 min-w-0 lg:h-auto lg:flex-1">
          {thisFy.isPending || lastFy.isPending ? (
            <div className="h-full animate-pulse rounded bg-[var(--dash-border)]" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart} margin={{ top: 4, right: 6, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--dash-border)" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  interval="preserveStartEnd"
                  minTickGap={6}
                  tick={{ fontSize: 11, fill: 'var(--dash-fg-muted)' }}
                />
                <YAxis
                  width={44}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: 'var(--dash-fg-muted)' }}
                  tickFormatter={(value: number) =>
                    format.number(value, { notation: 'compact', maximumFractionDigits: 1 })
                  }
                />
                <Tooltip
                  formatter={(value, name) => [
                    value === null || value === undefined ? '—' : format.money(String(value)),
                    name === 'current'
                      ? t('commission.thisFiscalYearLegend')
                      : t('commission.lastFiscalYearLegend'),
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="current"
                  name="current"
                  dot={false}
                  strokeWidth={2}
                  className="stroke-[var(--dash-chart-collection)]"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="previous"
                  name="previous"
                  dot={false}
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  className="stroke-[var(--dash-chart-purchase)]"
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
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
