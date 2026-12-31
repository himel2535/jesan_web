import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { EmployeesList } from '@/modules/dealership/payroll/employees-list';

export default async function EmployeesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'employee.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.payroll');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <EmployeesList slug={slug} businessId={gate.business.id} />
    </>
  );
}
