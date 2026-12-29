'use client';

import { HandCoins, ShieldCheck, TriangleAlert, Users, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/core/api/errors';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { KpiGrid, KpiStat } from '../../capital/ui';
import { useCustomerSummary } from '../api';
import { Figure, PendingFigure } from '../shared/display';
import { LoadError } from '../shared/states';
import type { CustomerSummaryFilters } from '../types';

/** On a phone the due takes a whole row and the others stand two by two. */
const COLUMNS =
  'grid-cols-2 [&>:first-child]:col-span-2 lg:grid-cols-5 lg:[&>:first-child]:col-span-1';
const COLUMNS_NO_COUNT = 'grid-cols-2 lg:grid-cols-4';

/**
 * The customers of the list's filters added up (`GET customers/summary`, `customer.due.view`):
 * what they owe and how many owe, their credit limits, who is over one, advances, and how many
 * customers. A salesman's are of their own areas (the API's scope). Every figure is jesan-api's;
 * without the permission there are no cards at all.
 */
export function CustomerTotals({
  slug,
  businessId,
  filters,
  withCount = true,
}: {
  slug: string;
  businessId: string;
  filters: CustomerSummaryFilters;
  /** Off where the page already shows how many customers (a salesman's page). */
  withCount?: boolean;
}) {
  const t = useTranslations('dealership.customers.totals');
  const format = useFormat();
  const canSeeDue = useCan('customer.due.view');
  const query = useCustomerSummary(slug, businessId, filters, canSeeDue);

  if (!canSeeDue) return null;
  if (query.isError) {
    if (query.error instanceof ApiError && query.error.status === 403) return null;
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  // The frame and labels are drawn at once, so nothing below moves when the figures land.
  const totals = query.data;
  const note = (text: string | undefined) => text ?? <PendingFigure />;

  return (
    <section aria-label={t('title')} aria-busy={query.isFetching}>
      <KpiGrid columns={withCount ? COLUMNS : COLUMNS_NO_COUNT}>
        <KpiStat
          hue="orange"
          icon={Wallet}
          label={t('due')}
          value={<Figure value={totals?.due} />}
          note={note(
            totals && t('dueNote', { count: totals.dueCount, total: totals.customerCount }),
          )}
        />
        <KpiStat
          hue="blue"
          icon={ShieldCheck}
          label={t('creditLimit')}
          value={<Figure value={totals?.creditLimit} />}
          note={note(totals && t('creditLimitNote', { count: totals.creditLimitCount }))}
        />
        <KpiStat
          hue="purple"
          icon={TriangleAlert}
          label={t('overLimit')}
          value={<Figure value={totals?.overLimitAmount} />}
          note={note(totals && t('overLimitNote', { count: totals.overLimitCount }))}
        />
        <KpiStat
          hue="teal"
          icon={HandCoins}
          label={t('advance')}
          value={<Figure value={totals?.advance} />}
          note={note(totals && t('advanceNote', { count: totals.advanceCount }))}
        />
        {withCount ? (
          <KpiStat
            hue="green"
            icon={Users}
            label={t('customers')}
            value={
              totals ? (
                <span className="tabular-nums">{format.number(totals.customerCount)}</span>
              ) : (
                <PendingFigure />
              )
            }
            note={t('customersNote')}
          />
        ) : null}
      </KpiGrid>
    </section>
  );
}
