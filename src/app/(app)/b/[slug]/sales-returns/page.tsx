import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalesReturnsList } from '@/modules/dealership/sales/returns/sales-returns-list';
import { PageHeader } from '@/core/ui/page-header';

export default async function SalesReturnsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'sales.return.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.sales.salesReturns');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <SalesReturnsList slug={slug} businessId={gate.business.id} />
    </>
  );
}
