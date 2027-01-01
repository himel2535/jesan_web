'use client';

import { CircleCheck, Wallet, Clock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useSalarySummary } from './api';
import { useMonthLabel } from './month';

/**
 * One month's salary at a glance: paid, agreed and what is left. Every figure is the API's;
 * "left" never goes below zero, because paying above the agreed amount is not a debt.
 */
export function SalarySummaryCards({
  slug,
  businessId,
  periodMonth,
}: {
  slug: string;
  businessId: string;
  periodMonth: string;
}) {
  const t = useTranslations('dealership.payroll.salary.summary');
  const format = useFormat();
  const monthLabel = useMonthLabel();
  const query = useSalarySummary(slug, businessId, periodMonth);

  const skeleton = (
    <SummaryTileGrid className="sm:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <SummaryTile
          key={i}
          hue="green"
          icon={<Wallet aria-hidden className="size-3.5" />}
          label=""
          value={null}
          loading
        />
      ))}
    </SummaryTileGrid>
  );

  if (query.isPending) return skeleton;
  if (query.isError) {
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;

  return (
    <SummaryTileGrid className="sm:grid-cols-3">
      <SummaryTile
        hue="green"
        icon={<CircleCheck aria-hidden className="size-3.5" />}
        label={t('totalPaid')}
        value={<Money value={data.totalPaid} />}
        note={`${monthLabel(periodMonth)} · ${t('paymentCount', { count: format.number(data.paymentCount) })}`}
        highlighted
      />
      <SummaryTile
        hue="blue"
        icon={<Wallet aria-hidden className="size-3.5" />}
        label={t('totalAgreed')}
        value={<Money value={data.totalAgreed} />}
        note={t('employeeCount', { count: format.number(data.employeeCount) })}
      />
      <SummaryTile
        hue="orange"
        icon={<Clock aria-hidden className="size-3.5" />}
        label={t('totalRemaining')}
        value={<Money value={data.totalRemaining} />}
      />
    </SummaryTileGrid>
  );
}
