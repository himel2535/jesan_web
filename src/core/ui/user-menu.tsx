'use client';

import { navigateTo } from '@/core/lib/navigation';
import { Camera, Globe, KeyRound, LogOut, Palette, UserPen } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { apiFetch } from '@/core/api/client';
import { LOGIN_PATH } from '@/core/auth/constants';
import { useCurrentBusiness, useSession } from '@/core/auth/session-context';
import { localizedName } from '@/core/auth/types';
import type { Theme } from '@/core/theme/config';
import { Avatar } from './avatar';
import { Dropdown } from './dropdown';
import { LocaleSwitcher } from './locale-switcher';
import { ThemeToggle } from './theme-toggle';

const rowClass =
  'flex min-h-[52px] w-full items-center gap-3 rounded-xl px-4 text-left text-sm font-medium hover:bg-surface-muted transition-colors disabled:opacity-50';

export function UserMenu({ theme }: { theme: Theme }) {
  const t = useTranslations();
  const locale = useLocale();
  const { user } = useSession();
  const business = useCurrentBusiness();
  const [loggingOut, setLoggingOut] = useState(false);

  const roleLabel = business
    ? localizedName(business.role, locale)
    : user.isPlatformOwner
      ? t('userMenu.platformOwner')
      : null;

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiFetch('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } catch {
      // Ignore: going to /login is still right.
    }
    try {
      const { clearDeviceCaches } = await import('@/core/offline/device-cache');
      await clearDeviceCaches();
    } catch {
      // IndexedDB unavailable: nothing to clear.
    }
    navigateTo(LOGIN_PATH);
  };

  return (
    <Dropdown
      label={t('shell.userMenu')}
      triggerClassName="app-user size-10 justify-center rounded-full border-0 p-0"
      panelClassName="w-[360px] rounded-[22px]"
      trigger={
        <Avatar
          src={user.avatarUrl}
          name={user.name}
          size="md"
          className="ring-2 ring-border/50 transition-shadow hover:ring-primary/40"
        />
      }
    >
      {(close) => (
        <div className="flex flex-col gap-1">
          {/* Profile header — horizontal layout with tinted background */}
          <div className="flex items-center gap-3.5 rounded-xl bg-primary/5 px-4 py-3.5">
            <div className="relative shrink-0">
              <Avatar src={user.avatarUrl} name={user.name} size="lg" />
              <span
                aria-hidden
                className="absolute right-0.5 bottom-0.5 size-3.5 rounded-full border-2 border-surface bg-emerald-500"
              />
              <Link
                href="/account/profile"
                onClick={close}
                prefetch={false}
                className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full bg-primary text-primary-fg shadow-sm transition-transform hover:scale-110"
                aria-label={t('profile.changePhoto')}
              >
                <Camera className="size-3" />
              </Link>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold">{user.name}</p>
              <p className="truncate text-sm text-fg-muted">{user.email ?? user.phone}</p>
              {roleLabel ? (
                <span className="mt-1.5 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {roleLabel}
                </span>
              ) : null}
            </div>
          </div>

          {/* Action rows */}
          <div className="flex flex-col">
            <Link href="/account/profile" prefetch={false} onClick={close} className={rowClass}>
              <UserPen aria-hidden className="size-5 text-fg-muted" />
              {t('userMenu.editProfile')}
            </Link>
            <Link href="/account/password" prefetch={false} onClick={close} className={rowClass}>
              <KeyRound aria-hidden className="size-5 text-fg-muted" />
              {t('userMenu.changePassword')}
            </Link>
          </div>

          {/* Preferences — full-width rows */}
          <div className="flex flex-col border-t border-border pt-1">
            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
              <span className="flex items-center gap-3 text-sm font-medium">
                <Globe aria-hidden className="size-5 text-fg-muted" />
                {t('userMenu.language')}
              </span>
              <LocaleSwitcher />
            </div>
            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
              <span className="flex items-center gap-3 text-sm font-medium">
                <Palette aria-hidden className="size-5 text-fg-muted" />
                {t('userMenu.theme')}
              </span>
              <ThemeToggle initialTheme={theme} />
            </div>
          </div>

          {/* Sign out */}
          <div className="border-t border-border px-2 pt-1 pb-0.5">
            <button
              type="button"
              onClick={logout}
              disabled={loggingOut}
              className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-danger/8 text-sm font-medium text-danger transition-colors hover:bg-danger/15 disabled:opacity-50"
            >
              <LogOut aria-hidden className="size-5" />
              {loggingOut ? t('userMenu.loggingOut') : t('userMenu.logout')}
            </button>
          </div>
        </div>
      )}
    </Dropdown>
  );
}
