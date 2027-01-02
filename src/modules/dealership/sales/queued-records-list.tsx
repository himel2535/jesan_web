'use client';

import { useTranslations } from 'next-intl';
import type { QueuedRecord } from '@/core/offline/queued-records';
import { Pill } from '@/core/ui/pill';
import { Money } from '../master-data/shared/display';

/**
 * Records taken on this device and not sent yet (a collection, a delivery). The server's list does
 * not have them, so without this a salesman would see nothing after saving one with no connection.
 */
export function QueuedRecordsList({ records }: { records: QueuedRecord[] }) {
  const t = useTranslations('dealership.sales.orders');
  if (records.length === 0) return null;
  return (
    <section aria-label={t('queuedTitle')} className="space-y-2">
      <h2 className="text-sm font-semibold text-fg-muted">{t('queuedTitle')}</h2>
      <p className="text-sm text-fg-muted">{t('queuedHint')}</p>
      <ul className="space-y-2">
        {records.map((r) => (
          <li
            key={r.entryId}
            className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-3"
          >
            <div>
              <p className="font-medium">{r.summary?.party ?? ''}</p>
              {r.summary?.amount ? (
                <p className="text-sm">
                  <Money value={r.summary.amount} />
                </p>
              ) : null}
            </div>
            <Pill tone="warning">{t('queuedPill')}</Pill>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Said in place of a list the device cannot fetch: the sent records are on the server. */
export function OfflineListNote() {
  const t = useTranslations('dealership.sales');
  return (
    <p
      className="rounded-card border border-border bg-surface p-2 text-sm text-fg-muted"
      role="status"
    >
      {t('offlineListUnavailable')}
    </p>
  );
}
