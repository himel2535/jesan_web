'use client';

import { CircleCheck, HandCoins, History, Truck, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { KpiGrid, KpiStat } from '../../capital/ui';
import { useSupplierSummary } from '../api';
import { Balance, Figure, PendingFigure } from '../shared/display';
import { LoadError } from '../shared/states';

/** On a phone the due takes a whole row and the other four stand two by two above the list. */
const COLUMNS =
  'grid-cols-2 [&>:first-child]:col-span-2 lg:grid-cols-5 lg:[&>:first-child]:col-span-1';

/**
 * All suppliers together (`supplier.due.view`): what is owed now, bought and paid in all, paid
 * ahead, and the due brought in at the start. Always every supplier, whatever the list below is
 * searched for. Every figure is jesan-api's.
 */
export function SupplierTotals({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.suppliers.totals');
  const query = useSupplierSummary(slug, businessId, true);

  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  // The frame and labels are drawn at once, so nothing below moves when the figures land.
  const totals = query.data;
  const note = (text: string | undefined) => text ?? <PendingFigure />;

  return (
    <section aria-label={t('title')} aria-busy={query.isFetching}>
      <KpiGrid columns={COLUMNS}>
        <KpiStat
          hue="orange"
          icon={Wallet}
          label={t('due')}
          value={<Figure value={totals?.due} />}
          note={note(
            totals && t('dueNote', { count: totals.dueCount, total: totals.supplierCount }),
          )}
        />
        <KpiStat
          hue="purple"
          icon={Truck}
          label={t('purchased')}
          value={<Figure value={totals?.purchasedAmount} />}
          note={t('purchasedNote')}
        />
        <KpiStat
          hue="green"
          icon={CircleCheck}
          label={t('paid')}
          value={<Figure value={totals?.paidAmount} />}
          note={t('paidNote')}
        />
        <KpiStat
          hue="teal"
          icon={HandCoins}
          label={t('advance')}
          value={<Figure value={totals?.advance} />}
          note={note(totals && t('advanceNote', { count: totals.advanceCount }))}
        />
        <KpiStat
          hue="blue"
          icon={History}
          label={t('opening')}
          value={totals ? <Balance value={totals.openingBalance} /> : <PendingFigure />}
          note={t('openingNote')}
        />
      </KpiGrid>
    </section>
  );
}
