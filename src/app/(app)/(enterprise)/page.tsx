import { Building2, Footprints, Plus } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { requireSession } from '@/core/auth/session';
import { businessDisplayName, localizedName } from '@/core/auth/types';
import { businessBasePath } from '@/core/module-system/business-nav';
import { BackupReminder } from '@/core/settings/backup';
import { BusinessCard } from '@/core/ui/business-card';
import { hueForIndex } from '@/core/ui/dash-hues';
import { EmptyState } from '@/core/ui/empty-state';
import { getModuleManifest } from '@/modules/registry';
import { businessCardBgSrc, businessLogoSrc } from './business-logo';

/**
 * Enterprise Dashboard: one card per business the user can open, straight from GET /auth/me
 * (already fetched for this request, so no extra call). Money summaries come in a later phase.
 *
 * `.dash-scope` only wraps this page's own cards (not the sidebar/topbar): it activates the
 * `--dash-*` accent tokens the cards' hues read, already contrast-tested in `dash-contrast.test.ts`.
 *
 * The trailing "Add More Business" and "Jesan Footware · Coming Soon" tiles are static, not
 * data-driven (no business-creation API exists yet, and the latter names a specific future
 * business) — an owner-approved exception to "no business name in code", logged in DECISIONS.md.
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
    <div className="dash-scope">
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[var(--dash-border)] pb-2">
        <div>
          <h1 className="text-page-title font-semibold text-[var(--dash-fg)]">
            {t('dashboard.title')}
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
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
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
          <li>
            <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-[var(--dash-border)] p-2.5 text-center text-[var(--dash-fg-muted)]">
              <span className="inline-flex size-10 items-center justify-center rounded-full border border-[var(--dash-border)]">
                <Plus aria-hidden className="size-5" />
              </span>
              <p className="font-semibold text-[var(--dash-fg)]">
                {t('dashboard.addBusiness.title')}
              </p>
              <p className="text-sm">{t('dashboard.addBusiness.description')}</p>
            </div>
          </li>
          <li>
            <div className="flex min-h-32 flex-col gap-2 rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-2.5">
              <span className="w-fit rounded-full bg-[var(--dash-purple-card-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--dash-purple-accent)]">
                {t('dashboard.comingSoon.badge')}
              </span>
              <div className="flex items-start gap-1.5">
                <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg bg-[var(--dash-purple-icon-bg)] text-[var(--dash-purple-accent)]">
                  <Footprints aria-hidden className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-lg leading-snug font-semibold text-[var(--dash-fg)]">
                    {t('dashboard.comingSoon.name')}
                  </h2>
                  <p className="text-sm text-[var(--dash-fg-muted)]">
                    {t('dashboard.comingSoon.typeLabel')}
                  </p>
                </div>
              </div>
              <p className="line-clamp-2 text-sm text-[var(--dash-fg-muted)]">
                {t('dashboard.comingSoon.description')}
              </p>
            </div>
          </li>
        </ul>
      )}
      {businesses[0] ? <BackupReminder businessSlug={businesses[0].slug} /> : null}
    </div>
  );
}
