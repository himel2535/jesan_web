import { getTranslations } from 'next-intl/server';
import { CustomersTabs } from '@/modules/dealership/master-data/customers/customers-tabs';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SrAssignmentsPanel } from '@/modules/dealership/master-data/territory/sr-assignments-panel';
import { PageHeader } from '@/core/ui/page-header';

export default async function SalesmenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'territory.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.customers');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <CustomersTabs slug={slug} />
      <SrAssignmentsPanel slug={slug} businessId={gate.business.id} />
    </>
  );
}
