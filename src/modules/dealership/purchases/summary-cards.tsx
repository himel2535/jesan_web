'use client';

import { Box, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/core/api/errors';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { usePurchasesSummary } from './api';
import { Money, PendingFigure } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import type { PurchaseSummaryWindows, PurchaseTotals } from './types';

/** The Purchases page's cards, from one request that is separate from the list's. */
export function PurchasesSummaryCards({
  slug,
  businessId,
  early,
}: {
  slug: string;
  businessId: string;
  /** The server's own request for the same answer (`early-server.ts`). */
  early?: Promise<PurchaseSummaryWindows | null>;
}) {
  const { data, error, refetch } = usePurchasesSummary(slug, businessId, early);

  if (error) {
    // Whoever may not see the purchases gets no cards, not an error.
    if (error instanceof ApiError && error.status === 403) return null;
    return <LoadError error={error} onRetry={() => void refetch()} />;
  }
  return <PurchasesSummaryFrame data={data} />;
}

/** Without `data` yet: the same cards and labels, with the figures pending, so nothing moves. */
export function PurchasesSummaryFrame({ data }: { data?: PurchaseSummaryWindows }) {
  const t = useTranslations('dealership.purchases.summary');
  const format = useFormat();
  const maySeeCost = useCan('product.cost.view');

  const amount = (totals: PurchaseTotals | undefined) => {
    if (!totals) return maySeeCost ? <PendingFigure /> : null;
    return totals.totalAmount !== undefined ? <Money value={totals.totalAmount} /> : null;
  };

  return (
    <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <SummaryTile
        hue="blue"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('totalAmount')}
        value={amount(data?.total)}
      />
      <SummaryTile
        hue="green"
        icon={<Box aria-hidden className="size-3.5" />}
        label={t('totalQuantity')}
        value={data ? format.quantity(data.total.totalQuantity) : <PendingFigure />}
        note={
          data ? (
            t('thisMonthQuantity', { quantity: format.quantity(data.thisMonth.totalQuantity) })
          ) : (
            <PendingFigure />
          )
        }
      />
      <SummaryTile
        hue="purple"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('today')}
        value={amount(data?.today)}
      />
      <SummaryTile
        hue="orange"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('thisMonth')}
        value={amount(data?.thisMonth)}
      />
      <SummaryTile
        hue="blue"
        icon={<Truck aria-hidden className="size-3.5" />}
        label={t('thisFiscalYear')}
        value={amount(data?.thisFiscalYear)}
      />
    </SummaryTileGrid>
  );
}
