'use client';

import { Box, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/core/api/errors';
import { useFormat } from '@/core/i18n/use-format';
import { usePurchasesSummary } from './api';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import type { PurchaseTotals } from './types';

function PurchasesSummaryCardsSkeleton() {
  return (
    <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {Array.from({ length: 5 }, (_, i) => (
        <SummaryTile
          key={i}
          hue="blue"
          icon={<Truck aria-hidden className="size-3.5" />}
          label=""
          value={null}
          loading
        />
      ))}
    </SummaryTileGrid>
  );
}

/** The Purchases page's cards, from one request that is separate from the list's. */
export function PurchasesSummaryCards({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.purchases.summary');
  const format = useFormat();
  const { data, error, refetch } = usePurchasesSummary(slug, businessId);

  if (error) {
    // Whoever may not see the purchases gets no cards, not an error.
    if (error instanceof ApiError && error.status === 403) return null;
    return <LoadError error={error} onRetry={() => void refetch()} />;
  }
  if (!data) {
    return <PurchasesSummaryCardsSkeleton />;
  }

  const amount = ({ totalAmount }: PurchaseTotals) =>
    totalAmount !== undefined ? <Money value={totalAmount} /> : null;

  return (
    <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <SummaryTile
        hue="blue"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('totalAmount')}
        value={amount(data.total)}
      />
      <SummaryTile
        hue="green"
        icon={<Box aria-hidden className="size-3.5" />}
        label={t('totalQuantity')}
        value={format.quantity(data.total.totalQuantity)}
        note={t('thisMonthQuantity', { quantity: format.quantity(data.thisMonth.totalQuantity) })}
      />
      <SummaryTile
        hue="purple"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('today')}
        value={amount(data.today)}
      />
      <SummaryTile
        hue="orange"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('thisMonth')}
        value={amount(data.thisMonth)}
      />
      <SummaryTile
        hue="blue"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('thisFiscalYear')}
        value={amount(data.thisFiscalYear)}
      />
    </SummaryTileGrid>
  );
}
