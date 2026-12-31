'use client';

import { IdCard, UserMinus, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { useEmployeeSummary } from './api';

export function EmployeeSummaryCardsSkeleton() {
  return (
    <SummaryTileGrid className="sm:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <SummaryTile
          key={i}
          hue="blue"
          icon={<IdCard aria-hidden className="size-3.5" />}
          label=""
          value={null}
          loading
        />
      ))}
    </SummaryTileGrid>
  );
}

/**
 * How many people are on the books, and what a month of pay costs. The monthly total is only in
 * the answer with `employee.salary.view`; without it the card is not there at all, not blank.
 */
export function EmployeeSummaryCards({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.payroll.summary');
  const format = useFormat();
  const canSeeSalary = useCan('employee.salary.view');
  const query = useEmployeeSummary(slug, businessId);

  if (query.isPending) return <EmployeeSummaryCardsSkeleton />;
  if (query.isError) {
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  const showTotal = canSeeSalary && data.monthlySalaryTotal !== undefined;

  return (
    <SummaryTileGrid className="sm:grid-cols-3">
      <SummaryTile
        hue="blue"
        icon={<IdCard aria-hidden className="size-3.5" />}
        label={t('activeCount')}
        value={format.number(data.activeCount)}
      />
      <SummaryTile
        hue="purple"
        icon={<UserMinus aria-hidden className="size-3.5" />}
        label={t('inactiveCount')}
        value={format.number(data.inactiveCount)}
      />
      {showTotal ? (
        <SummaryTile
          hue="green"
          icon={<Wallet aria-hidden className="size-3.5" />}
          label={t('monthlySalaryTotal')}
          value={<Money value={data.monthlySalaryTotal as string} />}
          note={t('monthlySalaryNote')}
          highlighted
        />
      ) : null}
    </SummaryTileGrid>
  );
}
