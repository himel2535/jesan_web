import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalaryDetail } from '@/modules/dealership/payroll/salary-detail';

export default async function SalaryPaymentPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'salary.payment.view');
  if (!gate.ok) return gate.element;
  return <SalaryDetail slug={slug} businessId={gate.business.id} id={id} />;
}
