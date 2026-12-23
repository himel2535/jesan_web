import { Settings } from 'lucide-react';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { lookupBusiness } from '@/core/module-system/business-context';
import { getModuleManifest } from '@/modules/registry';
import { moduleSettingsTabs, settingsPath, settingsSections } from '@/core/settings/access';
import { EmptyState } from '@/core/ui/empty-state';

/** Opens the first section the user may see; otherwise says there is nothing here yet. */
export default async function SettingsIndexPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [lookup, t] = await Promise.all([lookupBusiness(slug), getTranslations('settings')]);
  if (lookup.status !== 'ok') return null;
  const sections = settingsSections(lookup.business.permissions);
  const manifest = getModuleManifest(lookup.business.type);
  const moduleTabs = moduleSettingsTabs(manifest?.settingsSections, lookup.business.permissions);
  if (!sections.any && moduleTabs.length === 0) return null; // layout shows 403
  if (sections.users) redirect(settingsPath(slug, 'users'));
  if (sections.roles) redirect(settingsPath(slug, 'roles'));
  if (sections.letterhead) redirect(settingsPath(slug, 'letterhead'));
  if (moduleTabs[0]) redirect(settingsPath(slug, moduleTabs[0].path));
  return (
    <EmptyState icon={Settings} title={t('nothingTitle')} description={t('nothingDescription')} />
  );
}
