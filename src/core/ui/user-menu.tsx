'use client';

import { navigateTo } from '@/core/lib/navigation';
import { Camera, KeyRound, LogOut, UserPen } from 'lucide-react';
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

const itemClass =
  'flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-surface-muted disabled:opacity-50';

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
    navigateTo(LOGIN_PATH);
  };

  return (
    <Dropdown
      label={t('shell.userMenu')}
      triggerClassName="app-user size-10 justify-center rounded-full border-0 p-0"
      panelClassName="w-80"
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
        <div className="flex flex-col">
          {/* Profile header */}
          <div className="flex flex-col items-center gap-2 border-b border-border px-4 pt-2 pb-4">
            <div className="relative">
              <Avatar src={user.avatarUrl} name={user.name} size="lg" />
              <Link
                href="/account/profile"
                onClick={close}
                prefetch={false}
                className="absolute -right-1 -bottom-1 flex size-7 items-center justify-center rounded-full bg-primary text-primary-fg shadow-sm transition-transform hover:scale-110"
                aria-label={t('profile.changePhoto')}
              >
                <Camera className="size-3.5" />
              </Link>
            </div>
            <div className="text-center">
              <p className="truncate text-base font-semibold">{user.name}</p>
              <p className="truncate text-sm text-fg-muted">{user.email ?? user.phone}</p>
              {roleLabel ? (
                <span className="mt-1 inline-block rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                  {roleLabel}
                </span>
              ) : null}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-0.5 border-b border-border py-1.5">
            <Link href="/account/profile" prefetch={false} onClick={close} className={itemClass}>
              <UserPen aria-hidden className="size-4 text-fg-muted" />
              {t('userMenu.editProfile')}
            </Link>
            <Link href="/account/password" prefetch={false} onClick={close} className={itemClass}>
              <KeyRound aria-hidden className="size-4 text-fg-muted" />
              {t('userMenu.changePassword')}
            </Link>
          </div>

          {/* Preferences */}
          <div className="flex flex-col gap-1 border-b border-border py-2">
            <div className="flex items-center justify-between gap-2 px-3">
              <span className="text-sm text-fg-muted">{t('userMenu.language')}</span>
              <LocaleSwitcher />
            </div>
            <div className="flex items-center justify-between gap-2 px-3">
              <span className="text-sm text-fg-muted">{t('userMenu.theme')}</span>
              <ThemeToggle initialTheme={theme} />
            </div>
          </div>

          {/* Sign out */}
          <div className="py-1.5">
            <button type="button" onClick={logout} disabled={loggingOut} className={itemClass}>
              <LogOut aria-hidden className="size-4 text-danger" />
              <span className="text-danger">
                {loggingOut ? t('userMenu.loggingOut') : t('userMenu.logout')}
              </span>
            </button>
          </div>
        </div>
      )}
    </Dropdown>
  );
}
