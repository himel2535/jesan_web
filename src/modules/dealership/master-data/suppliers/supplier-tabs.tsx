import { getTranslations } from 'next-intl/server';
import { can } from '@/core/auth/permissions';
import type { MeBusiness } from '@/core/auth/types';
import { TabNav } from '@/core/ui/tab-nav';

/** Details | Ledger tabs under a supplier's hero (server component, like `CustomerTabs`). */
export async function SupplierTabs({
  slug,
  supplierId,
  business,
}: {
  slug: string;
  supplierId: string;
  business: MeBusiness;
}) {
  const t = await getTranslations('dealership.purchases.ledger');
  const base = `/b/${encodeURIComponent(slug)}/suppliers/${encodeURIComponent(supplierId)}`;
  const items = [{ href: base, label: t('tabDetails') }];
  if (can(business.permissions, 'supplier.due.view'))
    items.push({ href: `${base}/ledger`, label: t('tabLedger') });
  return <TabNav label={t('tabsLabel')} items={items} exact />;
}
