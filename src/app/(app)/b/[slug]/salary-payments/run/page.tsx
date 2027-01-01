import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalaryRun } from '@/modules/dealership/payroll/salary-run';

export default async function SalaryRunPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'salary.payment.create');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.payroll.salary');
  return (
    <>
      <PageHeader title={t('runTitle')} />
      <SalaryRun slug={slug} businessId={gate.business.id} />
    </>
  );
}
