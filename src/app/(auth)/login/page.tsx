import { Lock } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { checkBackendHealth } from '@/core/api/health';
import { safeNextPath } from '@/core/auth/next-path';
import { getSession } from '@/core/auth/session';
import { LoginBackdrop } from '@/core/auth/ui/login-backdrop';
import { LoginForm } from '@/core/auth/ui/login-form';
import { LoginPreferences } from '@/core/auth/ui/login-preferences';
import { businessToday, formatNumber } from '@/core/i18n/format';
import { getShellPrefs } from '@/core/theme/server';
import { BrandLogo } from '@/core/ui/brand-logo';
import { DeveloperCredit } from '@/core/ui/developer-credit';

export async function generateMetadata() {
  const t = await getTranslations('auth');
  return { title: t('title') };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === 'string' ? params.next : null);
  const [session, backendUp, prefs, t, locale] = await Promise.all([
    getSession(),
    checkBackendHealth(),
    getShellPrefs(),
    getTranslations(),
    getLocale(),
  ]);

  // Already signed in (e.g. another tab refreshed the session): go where the user was heading.
  if (session.status === 'authenticated') redirect(next);

  const year = formatNumber(businessToday().slice(0, 4), locale, { useGrouping: false });
  const name = t('common.appName');

  return (
    <div className="login-scope relative isolate flex min-h-dvh flex-col overflow-hidden text-fg">
      <LoginBackdrop />
      <header className="relative z-10 flex justify-end p-4 sm:px-8 lg:absolute lg:top-0 lg:right-0 lg:px-14 lg:py-8">
        <LoginPreferences initialTheme={prefs.theme} />
      </header>
      <main
        id="main"
        className="login-body flex flex-1 flex-col justify-center gap-6 px-4 py-4 lg:p-0"
      >
        <div className="login-brand flex flex-col items-center lg:items-start">
          <BrandLogo alt={name} width={176} preload />
          <div className="hidden lg:block">
            <p className="login-welcome font-bold tracking-tight">
              {t('auth.welcome')}
              <span className="block text-accent-text">{name}</span>
            </p>
            <p className="login-tagline text-balance text-fg-muted">{t('auth.tagline')}</p>
            <span aria-hidden className="login-card-line mt-4 block h-1 w-32 rounded-full" />
          </div>
        </div>
        <div className="login-panel flex items-center justify-center lg:py-24">
          <div className="login-card relative w-full max-w-md rounded-[1.75rem] glass p-6 sm:p-8">
            <span
              aria-hidden
              className="login-card-line absolute top-0 left-8 h-1 w-36 rounded-full"
            />
            <div className="mb-6 text-center">
              <span
                aria-hidden
                className="login-lock mx-auto mb-3 flex size-20 items-center justify-center rounded-full text-accent-text"
              >
                <svg viewBox="0 0 24 24" className="size-12" fill="none">
                  <path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3" stroke="currentColor" strokeWidth="2.4" />
                  <rect x="4" y="9.5" width="16" height="12" rx="2.5" fill="currentColor" />
                  <circle cx="12" cy="14.5" r="1.7" className="fill-surface" />
                  <path d="M12 15v3" className="stroke-surface" strokeWidth="1.6" />
                </svg>
              </span>
              <h1 className="login-title text-page-title font-bold tracking-tight">
                {t('auth.title')}
              </h1>
              <p className="mt-1 text-base text-fg-muted">{t('auth.subtitle')}</p>
            </div>
            <LoginForm next={next} />
            <p className="mt-5 flex items-center justify-center gap-2 text-sm text-fg-muted">
              <Lock aria-hidden className="size-4" />
              {t('auth.secured')}
            </p>
          </div>
        </div>
      </main>
      <footer className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm text-fg-muted lg:absolute lg:inset-x-0 lg:bottom-0">
        {backendUp ? null : (
          <p role="status" className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full bg-danger" />
            {t('status.backendDown')}
          </p>
        )}
        <div className="flex items-center gap-7">
          <span
            aria-hidden
            className="hidden h-px w-60 bg-linear-to-r from-transparent to-field-border opacity-50 lg:block"
          />
          <div className="flex flex-col items-center gap-3 lg:flex-row lg:gap-5">
            <p>{t('auth.copyright', { year, name })}</p>
            <span aria-hidden className="hidden h-7 w-px bg-field-border opacity-50 lg:block" />
            <DeveloperCredit />
          </div>
          <span
            aria-hidden
            className="hidden h-px w-60 bg-linear-to-l from-transparent to-field-border opacity-50 lg:block"
          />
        </div>
      </footer>
    </div>
  );
}
