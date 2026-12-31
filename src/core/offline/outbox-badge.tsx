'use client';

import { CloudUpload } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useOffline } from './provider';

/**
 * A small badge in the topbar that shows the pending outbox count.
 * Clicking it navigates to the outbox page.
 */
export function OutboxBadge({ slug }: { slug: string }) {
  const t = useTranslations('offline');
  const { pendingCount, rejectedCount } = useOffline();

  const total = pendingCount + rejectedCount;
  if (total === 0) return null;

  const hasRejected = rejectedCount > 0;

  return (
    <Link
      href={`/b/${encodeURIComponent(slug)}/outbox`}
      className="hover:bg-surface-hover relative flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-fg-muted"
      aria-label={t('outboxBadgeLabel', { count: total })}
    >
      <CloudUpload aria-hidden className="size-4" />
      <span
        className={`flex size-5 items-center justify-center rounded-full text-[11px] leading-none font-bold text-white ${
          hasRejected ? 'bg-danger' : 'bg-warning-fg'
        }`}
      >
        {total > 99 ? '99+' : total}
      </span>
    </Link>
  );
}
