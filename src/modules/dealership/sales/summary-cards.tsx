'use client';

import { ClipboardList, ShoppingCart, Truck, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ApiError } from '@/core/api/errors';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { useSalesSummary } from './api';
import type { RecordCounts } from './types';

/**
 * The Sales page's cards, from one request that is separate from the list's, so neither waits for
 * the other. A group appears only when the API sends it; `useCan` only sizes the skeleton, so the
 * cards do not move when the figures arrive.
 */
export function SalesSummaryCards({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.sales.summary');
  const format = useFormat();
  const maySales = useCan('report.view');
  const mayDeliveries = useCan('delivery.view');
  const { data, error, refetch } = useSalesSummary(slug, businessId);

  if (error) {
    // Whoever may not see the orders gets no cards, not an error.
    if (error instanceof ApiError && error.status === 403) return null;
    return <LoadError error={error} onRetry={() => void refetch()} />;
  }

  const periodNote = (counts: RecordCounts) =>
    t('periodNote', {
      month: format.number(counts.thisMonth),
      fiscalYear: format.number(counts.thisFiscalYear),
    });

  return (
    <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {!data &&
        Array.from({ length: 1 + (maySales ? 4 : 0) + (mayDeliveries ? 1 : 0) }, (_, i) => (
          <SummaryTile
            key={i}
            hue="blue"
            icon={<Wallet aria-hidden className="size-3.5" />}
            label=""
            value={null}
            loading
          />
        ))}
      {data?.sales && (
        <>
          <SummaryTile
            hue="blue"
            icon={<Wallet aria-hidden className="size-3.5" />}
            label={t('todaySales')}
            value={<Money value={data.sales.today.totalAmount} />}
          />
          <SummaryTile
            hue="green"
            icon={<Wallet aria-hidden className="size-3.5" />}
            label={t('thisMonthSales')}
            value={<Money value={data.sales.thisMonth.totalAmount} />}
            note={t('quantityNote', {
              quantity: format.quantity(data.sales.thisMonth.totalQuantity),
            })}
          />
          <SummaryTile
            hue="orange"
            icon={<Wallet aria-hidden className="size-3.5" />}
            label={t('thisFiscalYearSales')}
            value={<Money value={data.sales.thisFiscalYear.totalAmount} />}
          />
          <SummaryTile
            hue="purple"
            icon={<ShoppingCart aria-hidden className="size-3.5" />}
            label={t('totalSales')}
            value={<Money value={data.sales.total.totalAmount} />}
          />
        </>
      )}
      {data && (
        <SummaryTile
          hue="orange"
          icon={<ClipboardList aria-hidden className="size-3.5" />}
          label={t('orders')}
          value={format.number(data.orders.total)}
          note={periodNote(data.orders)}
        />
      )}
      {data?.deliveries && (
        <SummaryTile
          hue="green"
          icon={<Truck aria-hidden className="size-3.5" />}
          label={t('deliveries')}
          value={format.number(data.deliveries.total)}
          note={periodNote(data.deliveries)}
        />
      )}
    </SummaryTileGrid>
  );
}
