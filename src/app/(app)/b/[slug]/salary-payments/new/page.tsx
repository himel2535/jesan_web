import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalaryForm } from '@/modules/dealership/payroll/salary-form';

export default async function NewSalaryPaymentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'salary.payment.create');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.payroll.salary');
  return (
    <>
      <PageHeader title={t('newTitle')} />
      <SalaryForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
