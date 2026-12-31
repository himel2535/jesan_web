import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalaryPaymentsPrint } from '@/modules/dealership/statements/list-prints';

export default async function SalaryPaymentsPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'salary.payment.view');
  if (!gate.ok) return gate.element;
  return <SalaryPaymentsPrint slug={slug} businessId={gate.business.id} />;
}
