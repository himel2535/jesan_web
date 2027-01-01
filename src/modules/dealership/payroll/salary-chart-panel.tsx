'use client';

import { Info, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/core/api/errors';
import { useFormat } from '@/core/i18n/use-format';
import { fiscalYearOf } from '../fiscal-period';
import { SalesBars } from '../dashboard/sales-bars';
import { useSalaryMonthly } from './api';

/** Takes the place of the bars until the figures arrive, so the box keeps its size. */
function ChartPlaceholder() {
  return <div className="h-full animate-pulse rounded bg-[var(--dash-border)]" />;
}

/**
 * How much salary goes out each month, the owner's own question. Twelve bars for this fiscal
 * year, straight from `GET salary-payments/monthly`: nothing is added up in the browser, and a
 * voided payment is already out of the API's figures.
 *
 * Hidden entirely for someone without `salary.payment.view` (the API answers 403).
 */
export function SalaryChartPanel({
  slug,
  businessId,
  today,
}: {
  slug: string;
  businessId: string;
  today: string;
}) {
  const t = useTranslations('dealership.payroll.salary');
  const format = useFormat();
  const fiscalYear = fiscalYearOf(today);
  const query = useSalaryMonthly(slug, businessId, { fiscalYear });

  if (query.error instanceof ApiError && query.error.status === 403) return null;

  const months = query.data?.months ?? [];
  const labels = months.map((row) => format.date(`${row.month}-01`, { month: 'short' }));
  const values = months.map((row) => Number(row.totalAmount));
  // Nothing paid all year: no empty frame, the page's own empty state already says it.
  if (query.data && !values.some((value) => value > 0)) return null;

  return (
    <section
      aria-labelledby="dash-salary"
      className="flex min-h-0 min-w-0 flex-col gap-1 overflow-y-auto rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-1.5 shadow-[var(--dash-shadow)] lg:h-full"
    >
      <h2
        id="dash-salary"
        className="flex items-center gap-1.5 text-sm font-semibold text-[var(--dash-fg)]"
      >
        <Wallet aria-hidden className="size-4 text-[var(--dash-primary)]" />
        {t('chart.title')}
      </h2>
      <div className="flex min-h-0 flex-1 flex-col gap-1">
        <div className="h-[220px] min-h-0 min-w-0 lg:h-auto lg:flex-1">
          {query.isPending ? (
            <ChartPlaceholder />
          ) : (
            <SalesBars
              labels={labels}
              series={[
                {
                  key: 'salary',
                  label: t('title'),
                  values,
                  dot: 'bg-[var(--dash-purple-accent)]',
                  className: 'fill-[var(--dash-purple-accent)]',
                },
              ]}
              labelledBy="dash-salary"
              axisLabel={(value) =>
                format.number(value, { notation: 'compact', maximumFractionDigits: 1 })
              }
              tooltipValue={(value) => (value === null ? '—' : format.money(String(value)))}
            />
          )}
        </div>
      </div>
      <p className="mt-auto flex shrink-0 items-center gap-1 text-[11px] text-[var(--dash-fg-muted)]">
        <Info aria-hidden className="size-3.5 shrink-0" />
        {query.data ? t('chart.total', { total: format.money(query.data.totalAmount) }) : null}
      </p>
    </section>
  );
}
