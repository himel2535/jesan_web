'use client';

import { Check, ChevronsUpDown, LayoutGrid, Store, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useCurrentBusiness, useSession } from '@/core/auth/session-context';
import { localizedName } from '@/core/auth/types';
import { businessBasePath } from '@/core/module-system/business-nav';
import { cn } from './cn';
import { Dropdown } from './dropdown';

/** The colored square behind each icon: the `--tile-*` gradient, a white glyph. */
function IconTile({ icon: Icon, small = false }: { icon: LucideIcon; small?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-tile-start to-tile-end text-tile-fg shadow-sm',
        small ? 'size-7 rounded-lg' : 'size-8 rounded-[0.625rem]',
      )}
    >
      <Icon className={small ? 'size-3.5' : 'size-4'} strokeWidth={2.25} />
    </span>
  );
}

/**
 * Topbar menu to jump between the businesses the user can open (from GET /auth/me). Each one goes
 * by its own name, never by the supplier it distributes for. The toggle is a bordered pill that
 * may shrink (its name truncates), so the bar never runs past a narrow phone's edge.
 */
export function BusinessSwitcher() {
  const t = useTranslations('business');
  const locale = useLocale();
  const { businesses } = useSession();
  const current = useCurrentBusiness();
  const currentName = current ? localizedName(current, locale) : t('allBusinesses');

  return (
    <Dropdown
      label={t('switcherLabel')}
      align="start"
      className="min-w-0 flex-1 sm:flex-initial"
      triggerClassName="app-switcher max-w-[min(18rem,100%)] rounded-xl border border-border bg-surface py-1 pr-2.5 pl-1 shadow-card"
      trigger={
        <>
          <IconTile icon={current ? Store : LayoutGrid} />
          <span className="truncate text-sm font-semibold">{currentName}</span>
          <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-fg-muted" />
        </>
      }
    >
      {(close) => (
        <ul className="flex flex-col gap-1">
          <li>
            <Link
              href="/"
              prefetch={false}
              onClick={close}
              aria-current={current ? undefined : 'page'}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-surface-muted',
                !current && 'font-semibold',
              )}
            >
              <IconTile icon={LayoutGrid} small />
              <span className="flex-1 truncate">{t('allBusinesses')}</span>
              {current ? null : <Check aria-hidden className="size-4" />}
            </Link>
          </li>
          {businesses.map((business) => {
            const isCurrent = business.slug === current?.slug;
            return (
              <li key={business.id}>
                <Link
                  href={businessBasePath(business.slug)}
                  prefetch={false}
                  onClick={close}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    'flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-surface-muted',
                    isCurrent && 'font-semibold',
                  )}
                >
                  <IconTile icon={Store} small />
                  <span className="flex-1 truncate">{localizedName(business, locale)}</span>
                  {isCurrent ? <Check aria-hidden className="size-4" /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Dropdown>
  );
}
