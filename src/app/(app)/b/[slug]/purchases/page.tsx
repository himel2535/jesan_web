import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { startPurchases } from '@/modules/dealership/purchases/early-server';
import { PurchasesList } from '@/modules/dealership/purchases/purchases-list';
import { PageHeader } from '@/core/ui/page-header';

export default async function PurchasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const [gate, early] = await Promise.all([
    dealershipPage(slug, 'purchase.view'),
    startPurchases(slug, searchParams),
  ]);
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.purchases');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <PurchasesList slug={slug} businessId={gate.business.id} early={early} />
    </>
  );
}
