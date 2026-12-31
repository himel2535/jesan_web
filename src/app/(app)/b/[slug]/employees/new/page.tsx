import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { EmployeeForm } from '@/modules/dealership/payroll/employee-form';

export default async function NewEmployeePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'employee.manage');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.payroll');
  return (
    <>
      <PageHeader title={t('newTitle')} />
      <EmployeeForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
