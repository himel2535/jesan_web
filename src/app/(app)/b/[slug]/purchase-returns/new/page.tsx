import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PurchaseReturnForm } from '@/modules/dealership/purchases/returns/purchase-return-form';
import { PageHeader } from '@/core/ui/page-header';

export default async function NewPurchaseReturnPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'purchase.return.create');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.purchases.purchaseReturns');
  return (
    <>
      <PageHeader title={t('newTitle')} description={t('newSubtitle')} />
      <PurchaseReturnForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
