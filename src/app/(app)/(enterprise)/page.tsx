import { Building2 } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireSession } from '@/core/auth/session';
import { businessDisplayName, localizedName } from '@/core/auth/types';
import { businessBasePath } from '@/core/module-system/business-nav';
import { BackupReminder } from '@/core/settings/backup';
import { BusinessCard } from '@/core/ui/business-card';
import { hueForIndex } from '@/core/ui/dash-hues';
import { EmptyState } from '@/core/ui/empty-state';
import { getModuleManifest } from '@/modules/registry';
import { EnterpriseBg } from '@/core/ui/enterprise-bg';
import { businessCardBgSrc, businessLogoSrc } from './business-logo';

/**
 * Enterprise Dashboard: one card per business the user can open, straight from GET /auth/me
 * (already fetched for this request, so no extra call). Money summaries come in a later phase.
 *
 * `.dash-scope` only wraps this page's own cards (not the sidebar/topbar): it activates the
 * `--dash-*` accent tokens the cards' hues read, already contrast-tested in `dash-contrast.test.ts`.
 *
 * No static "Add More Business" or "Jesan Footware · Coming Soon" tiles here (2026-12-28 premium
 * redesign removed them — DECISIONS.md): the grid holds only the real, API-driven businesses.
 */
export default async function EnterpriseDashboardPage() {
  const [session, t, locale] = await Promise.all([
    requireSession(),
    getTranslations(),
    getLocale(),
  ]);
  if (session.status !== 'authenticated') return null;
  const translate = t as unknown as (key: string) => string;
  const { businesses } = session.me;

  return (
    <div className="dash-scope relative min-h-[calc(100vh-6rem)]">
      <EnterpriseBg />
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[var(--dash-border)] pb-3">
        <div>
          <h1 className="text-page-title font-semibold text-[var(--dash-fg)]">
            {t('dashboard.welcomeBackPrefix')}{' '}
            <span className="text-[var(--dash-blue-accent)]">{t('dashboard.title')}</span>{' '}
            <span aria-hidden>{'👋'}</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--dash-fg-muted)]">{t('dashboard.description')}</p>
        </div>
        <p className="hidden text-sm text-[var(--dash-fg-muted)] italic sm:block">
          {t('dashboard.tagline')}
        </p>
      </header>
      {businesses.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={t('dashboard.emptyTitle')}
          description={t('dashboard.emptyDescription')}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((business, index) => {
            const manifest = getModuleManifest(business.type);
            const typeLabel = manifest
              ? translate(`${manifest.namespace}.typeName`)
              : business.type;
            return (
              <li key={business.id}>
                <BusinessCard
                  href={businessBasePath(business.slug)}
                  hue={hueForIndex(index)}
                  logoSrc={businessLogoSrc((business.principalSupplier ?? business).nameEn)}
                  bgSrc={businessCardBgSrc((business.principalSupplier ?? business).nameEn)}
                  heading={
                    business.cardHeading
                      ? localizedName(business.cardHeading, locale)
                      : t('dashboard.cardHeading')
                  }
                  name={businessDisplayName(business, locale)}
                  typeLabel={typeLabel}
                  roleText={t('dashboard.role', { role: localizedName(business.role, locale) })}
                />
              </li>
            );
          })}
        </ul>
      )}
      {businesses[0] ? <BackupReminder businessSlug={businesses[0].slug} /> : null}
    </div>
  );
}
