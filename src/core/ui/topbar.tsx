'use client';

import { Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Theme } from '@/core/theme/config';
import dynamic from 'next/dynamic';

const OutboxBadgeInTopbar = dynamic(
  () => import('@/core/offline/outbox-badge-topbar').then((m) => m.OutboxBadgeInTopbar),
  { ssr: false },
);
import { BusinessSwitcher } from './business-switcher';
import { cn } from './cn';
import { NotificationBell } from './notification-bell';
import { usePageTitle } from './page-title';
import { TopbarDate } from './topbar-date';
import { UserMenu } from './user-menu';

/**
 * Top bar: menu button (phones), business switcher, current month, the pending-approvals bell and the user menu (language, theme, password,
 * sign out). No blur here: blur is limited to cards, the sidebar and modals (DECISIONS.md).
 *
 * Phones: the menu button's glyph sits on the bar's padding line (`-ml-2.5` takes back the
 * button's own inset), so the space left of it equals the space right of the avatar. The
 * switcher shrinks before anything else; the page-title chip takes a line of its own below `sm`.
 */
export function Topbar({ theme, onOpenMenu }: { theme: Theme; onOpenMenu: () => void }) {
  const t = useTranslations();
  const pageTitle = usePageTitle();

  return (
    <header className="app-topbar sticky top-0 z-20 flex min-h-16 flex-wrap items-center gap-x-1.5 gap-y-2 border-b border-border bg-surface/95 px-4 py-2 sm:flex-nowrap sm:py-0 print:hidden">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label={t('shell.openMenu')}
        className="-ml-2.5 inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-fg hover:bg-surface-muted md:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </button>
      <BusinessSwitcher />
      {/* Always render to reserve the second line on phones, avoiding CLS when the title registers after hydration. */}
      <h1
        className="order-last min-w-0 basis-full sm:order-none sm:basis-auto"
        title={pageTitle ?? undefined}
        aria-hidden={!pageTitle || undefined}
      >
        <span
          className={cn(
            'inline-block max-w-full truncate rounded-full px-3 py-1 align-middle text-sm font-semibold',
            pageTitle ? 'bg-surface-muted text-fg' : 'invisible',
          )}
        >
          {pageTitle || '\u00A0'}
        </span>
      </h1>
      <div className="ml-auto flex shrink-0 items-center gap-2 pl-1">
        <TopbarDate />
        <OutboxBadgeInTopbar />
        <NotificationBell />
        <UserMenu theme={theme} />
      </div>
    </header>
  );
}
