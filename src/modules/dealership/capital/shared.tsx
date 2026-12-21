'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/core/ui/cn';
import { TabNav } from '@/core/ui/tab-nav';
import type { DocumentStatus } from './types';

// The date, filter and method helpers are the expense page's own, used here unchanged.
export { dateParam, useBusinessDay, useMethodLabel, useSetFilters } from '../expenses/shared';

export function StatusText({ status }: { status: DocumentStatus }) {
  const t = useTranslations('dealership.capital.status');
  return (
    <span className={cn('text-sm font-medium', status === 'void' ? 'text-danger' : 'text-success')}>
      {t(status)}
    </span>
  );
}

/** The five sections of the owner's Capital area; every one needs `capital.view`. */
export function CapitalTabs({ slug }: { slug: string }) {
  const t = useTranslations('dealership.capital.tabs');
  const base = `/b/${encodeURIComponent(slug)}/capital`;
  return (
    <TabNav
      label={t('label')}
      items={[
        // The overview lives at the area's own path, so it must not stay lit on its children.
        { href: base, label: t('overview'), exact: true },
        { href: `${base}/investors`, label: t('investors') },
        { href: `${base}/entries`, label: t('entries') },
        { href: `${base}/transfers`, label: t('transfers') },
        { href: `${base}/method-transfers`, label: t('methodTransfers') },
      ]}
    />
  );
}

export const buttonLink =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:opacity-90';
