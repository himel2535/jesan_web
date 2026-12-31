import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { EmployeeEdit } from '@/modules/dealership/payroll/employee-detail';

export default async function EditEmployeePage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'employee.manage');
  if (!gate.ok) return gate.element;
  return <EmployeeEdit slug={slug} businessId={gate.business.id} id={id} />;
}
