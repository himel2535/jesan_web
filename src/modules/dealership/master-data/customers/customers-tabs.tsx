import { getTranslations } from 'next-intl/server';
import { TabNav } from '@/core/ui/tab-nav';

/** "Customers | Areas | Territory | Salesmen | Targets" tabs on the list pages (server component). */
export async function CustomersTabs({ slug }: { slug: string }) {
  const t = await getTranslations('dealership.customers');
  const base = `/b/${encodeURIComponent(slug)}/customers`;
  return (
    <TabNav
      label={t('tabsLabel')}
      items={[
        { href: base, label: t('tabCustomers') },
        { href: `${base}/areas`, label: t('tabAreas') },
        { href: `${base}/territory`, label: t('tabTerritory') },
        { href: `${base}/salesmen`, label: t('tabSalesmen'), exact: false },
        { href: `${base}/targets`, label: t('tabTargets') },
      ]}
      exact
      variant="pill"
    />
  );
}
