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
 * No welcome heading (owner, 2026-12-29): the cards sit right under the top bar; the page keeps a
 * screen-reader-only h1. `.biz-home` lets glass.css draw this page's own top-bar waves.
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
    <div className="dash-scope biz-home relative min-h-[calc(100dvh-6rem)]">
      <EnterpriseBg />
      <div className="relative z-10 pt-1 md:pt-2">
        <h1 className="sr-only">{t('dashboard.title')}</h1>
        {businesses.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={t('dashboard.emptyTitle')}
            description={t('dashboard.emptyDescription')}
          />
        ) : (
          <ul className="grid auto-rows-fr grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {businesses.map((business, index) => {
              const manifest = getModuleManifest(business.type);
              const typeLabel = manifest
                ? translate(`${manifest.namespace}.typeName`)
                : business.type;
              return (
                <li key={business.id} className="h-full">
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
    </div>
  );
}
