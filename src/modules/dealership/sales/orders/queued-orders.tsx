'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useCan } from '@/core/auth/can';
import type { QueuedRecord } from '@/core/offline/queued-records';
import { Pill } from '@/core/ui/pill';
import { Money } from '../../master-data/shared/display';

const actionClass =
  'hover:bg-surface-hover inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-medium text-primary';

/** The collection form needs the customer chosen before it can name an order. */
function collectParams(record: QueuedRecord): string {
  const customerId = (record.body as { customerId?: string } | null)?.customerId;
  const params = new URLSearchParams();
  if (customerId) params.set('customerId', customerId);
  params.set('orderId', record.ref);
  return params.toString();
}

/**
 * Orders taken on this device that have not reached the server yet. They are not in the server's
 * list, so without this a salesman would see nothing after saving one with no connection. Each
 * can be delivered or collected against at once (the forms take the outbox handle).
 */
export function QueuedOrders({ slug, records }: { slug: string; records: QueuedRecord[] }) {
  const t = useTranslations('dealership.sales.orders');
  const to = useTranslations('offline');
  const canDeliver = useCan('delivery.create');
  const canCollect = useCan('collection.create');
  if (records.length === 0) return null;
  const base = `/b/${encodeURIComponent(slug)}`;

  return (
    <section aria-label={t('queuedTitle')} className="space-y-2">
      <h2 className="text-sm font-semibold text-fg-muted">{t('queuedTitle')}</h2>
      <p className="text-sm text-fg-muted">{t('queuedHint')}</p>
      <ul className="space-y-2">
        {records.map((r) => (
          <li key={r.entryId} className="rounded-card border border-border bg-surface p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">{r.summary?.party ?? ''}</p>
              <Pill tone="warning">{t('queuedPill')}</Pill>
            </div>
            {r.summary?.amount ? (
              <p className="mt-1 text-sm">
                <Money value={r.summary.amount} />
              </p>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-2">
              {canDeliver ? (
                <Link
                  href={`${base}/deliveries/new?orderId=${encodeURIComponent(r.ref)}`}
                  className={actionClass}
                >
                  {to('deliverNow')}
                </Link>
              ) : null}
              {canCollect ? (
                <Link href={`${base}/collections/new?${collectParams(r)}`} className={actionClass}>
                  {to('collectNow')}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
