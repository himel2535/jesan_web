import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { DesignationsPanel } from '@/modules/dealership/payroll/designations-panel';

export default async function DesignationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'employee.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.payroll.designations');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <DesignationsPanel slug={slug} businessId={gate.business.id} />
    </>
  );
}
