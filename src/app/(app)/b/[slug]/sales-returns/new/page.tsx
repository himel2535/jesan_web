import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalesReturnForm } from '@/modules/dealership/sales/returns/sales-return-form';
import { PageHeader } from '@/core/ui/page-header';

export default async function NewSalesReturnPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'sales.return.create');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.sales.salesReturns');
  return (
    <>
      <PageHeader title={t('newTitle')} description={t('newSubtitle')} />
      <SalesReturnForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
