import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalaryList } from '@/modules/dealership/payroll/salary-list';

export default async function SalaryPaymentsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'salary.payment.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.payroll.salary');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <SalaryList slug={slug} businessId={gate.business.id} />
    </>
  );
}
