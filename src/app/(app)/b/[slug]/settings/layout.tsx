import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { lookupBusiness } from '@/core/module-system/business-context';
import { getModuleManifest } from '@/modules/registry';
import { moduleSettingsTabs, settingsPath, settingsSections } from '@/core/settings/access';
import { BackupCard } from '@/core/settings/backup';
import { DangerZone } from '@/core/settings/danger-zone';
import { TabNav } from '@/core/ui/tab-nav';
import { Forbidden } from '@/core/ui/forbidden';
import { PageHeader } from '@/core/ui/page-header';

/**
 * Settings of one business: needs `settings.view`, OR a module settings tab the user may open
 * (e.g. Opening Balance), which is a UI gate — the API checks every call.
 */
export default async function SettingsLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [lookup, t] = await Promise.all([lookupBusiness(slug), getTranslations('settings')]);
  if (lookup.status !== 'ok') return null; // the business layout already shows 403/404/unavailable
  const sections = settingsSections(lookup.business.permissions);
  const manifest = getModuleManifest(lookup.business.type);
  const moduleTabs = moduleSettingsTabs(manifest?.settingsSections, lookup.business.permissions);
  if (!sections.any && moduleTabs.length === 0) return <Forbidden />;

  const tAny = (await getTranslations()) as unknown as (key: string) => string;
  const items = [
    ...(sections.users ? [{ href: settingsPath(slug, 'users'), label: t('tabUsers') }] : []),
    ...(sections.roles ? [{ href: settingsPath(slug, 'roles'), label: t('tabRoles') }] : []),
    ...(sections.letterhead
      ? [{ href: settingsPath(slug, 'letterhead'), label: t('tabLetterhead') }]
      : []),
    ...moduleTabs.map((section) => ({
      href: settingsPath(slug, section.path),
      label: tAny(section.labelKey),
    })),
  ];

  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: lookup.name })} />
      <TabNav label={t('navLabel')} items={items} variant="pill" />
      {children}
      <BackupCard />
      <DangerZone />
    </>
  );
}
