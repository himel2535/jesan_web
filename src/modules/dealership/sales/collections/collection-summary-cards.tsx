'use client';

import { Truck, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/core/api/errors';
import { useCollectionsSummary } from '../api';
import { Money } from '../../master-data/shared/display';
import { LoadError } from '../../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../../dashboard/summary-tile';

function CollectionsSummaryCardsSkeleton() {
  return (
    <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <SummaryTile
          key={i}
          hue="blue"
          icon={<Wallet aria-hidden className="size-3.5" />}
          label=""
          value={null}
          loading
        />
      ))}
    </SummaryTileGrid>
  );
}

/** The Collections page's cards, from one request that is separate from the list's. */
export function CollectionsSummaryCards({
  slug,
  businessId,
}: {
  slug: string;
  businessId: string;
}) {
  const t = useTranslations('dealership.sales.collections.summary');
  const { data, error, refetch } = useCollectionsSummary(slug, businessId);

  if (error) {
    // Whoever may not see the totals (`report.view`) gets no cards, not an error.
    if (error instanceof ApiError && error.status === 403) return null;
    return <LoadError error={error} onRetry={() => void refetch()} />;
  }
  if (!data) {
    return <CollectionsSummaryCardsSkeleton />;
  }

  return (
    <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-4">
      <SummaryTile
        hue="blue"
        icon={<Wallet aria-hidden className="size-3.5" />}
        label={t('total')}
        value={<Money value={data.total.totalAmount} />}
      />
      <SummaryTile
        hue="green"
        icon={<Wallet aria-hidden className="size-3.5" />}
        label={t('today')}
        value={<Money value={data.today.totalAmount} />}
      />
      <SummaryTile
        hue="purple"
        icon={<Wallet aria-hidden className="size-3.5" />}
        label={t('thisMonth')}
        value={<Money value={data.thisMonth.totalAmount} />}
      />
      <SummaryTile
        hue="orange"
        icon={<Wallet aria-hidden className="size-3.5" />}
        label={t('thisFiscalYear')}
        value={<Money value={data.thisFiscalYear.totalAmount} />}
      />
      <SummaryTile
        hue="blue"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('freightTotal')}
        value={<Money value={data.total.totalFreightAmount} />}
      />
      <SummaryTile
        hue="green"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('freightToday')}
        value={<Money value={data.today.totalFreightAmount} />}
      />
      <SummaryTile
        hue="purple"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('freightThisMonth')}
        value={<Money value={data.thisMonth.totalFreightAmount} />}
      />
      <SummaryTile
        hue="orange"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('freightThisFiscalYear')}
        value={<Money value={data.thisFiscalYear.totalFreightAmount} />}
      />
    </SummaryTileGrid>
  );
}
