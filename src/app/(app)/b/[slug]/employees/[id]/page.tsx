import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { EmployeeDetail } from '@/modules/dealership/payroll/employee-detail';

export default async function EmployeePage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'employee.view');
  if (!gate.ok) return gate.element;
  return <EmployeeDetail slug={slug} businessId={gate.business.id} id={id} />;
}
