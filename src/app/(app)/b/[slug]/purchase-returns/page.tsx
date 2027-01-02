import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PurchaseReturnsList } from '@/modules/dealership/purchases/returns/purchase-returns-list';
import { PageHeader } from '@/core/ui/page-header';

export default async function PurchaseReturnsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'purchase.return.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.purchases.purchaseReturns');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <PurchaseReturnsList slug={slug} businessId={gate.business.id} />
    </>
  );
}
