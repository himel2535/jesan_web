'use client';

import {
  ArrowLeftRight,
  ArrowRightLeft,
  CalendarRange,
  Landmark,
  LayoutDashboard,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { StatusPill } from '@/core/ui/detail-page';
import { inputClass } from '@/core/ui/text-field';
import type { DocumentStatus } from './types';

// The date, filter and method helpers are the expense page's own, used here unchanged.
export { dateParam, useBusinessDay, useMethodLabel, useSetFilters } from '../expenses/shared';

export function StatusText({ status }: { status: DocumentStatus }) {
  const t = useTranslations('dealership.capital.status');
  return (
    <span className="dash-scope inline-flex">
      <StatusPill tone={status === 'void' ? 'danger' : 'success'}>{t(status)}</StatusPill>
    </span>
  );
}

/**
 * The sections of the Capital area. The owner's money pages need `capital.view`; the opening
 * balance has its own `opening.balance.*` permissions, so each tab shows only to who may open it.
 */
export function CapitalTabs({ slug }: { slug: string }) {
  const t = useTranslations('dealership.capital.tabs');
  const pathname = usePathname();
  const canCapital = useCan('capital.view');
  const canOpening = useCan({ anyOf: ['opening.balance.view', 'opening.balance.manage'] });
  const base = `/b/${encodeURIComponent(slug)}/capital`;
  const items = [
    ...(canCapital
      ? [
          { href: base, label: t('overview'), icon: LayoutDashboard },
          { href: `${base}/investors`, label: t('investors'), icon: Users },
          { href: `${base}/entries`, label: t('entries'), icon: Landmark },
          { href: `${base}/transfers`, label: t('transfers'), icon: ArrowLeftRight },
          { href: `${base}/method-transfers`, label: t('methodTransfers'), icon: ArrowRightLeft },
        ]
      : []),
    ...(canOpening
      ? [{ href: `${base}/opening-balance`, label: t('openingBalance'), icon: CalendarRange }]
      : []),
  ];
  if (items.length < 2) return null;
  return (
    <nav
      aria-label={t('label')}
      className="mb-2 rounded-card border border-border bg-surface p-0.75 shadow-sm"
    >
      <ul className="relative flex gap-1 overflow-x-auto md:flex-wrap">
        {items.map(({ href, label, icon: Icon }) => {
          // The overview lives at the area's own path, so it must not stay lit on its children.
          const active = pathname === href || (href !== base && pathname.startsWith(`${href}/`));
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap',
                  active
                    ? 'bg-primary text-primary-fg'
                    : 'text-fg-muted hover:bg-surface-muted hover:text-fg',
                )}
              >
                <Icon aria-hidden className="size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * A filter's control on the capital lists: a little tighter on laptop screens, so five filters,
 * "Print" and the "add" button still fit on one line beside the open sidebar.
 */
export const filterControl = cn(inputClass, 'xl:max-2xl:px-2 xl:max-2xl:text-sm');

export const buttonLink =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:opacity-90';
