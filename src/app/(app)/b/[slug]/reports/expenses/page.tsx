import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { ExpensesReport } from '@/modules/dealership/reports/expenses-report';

export default async function ExpensesReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <ExpensesReport slug={slug} businessId={gate.business.id} />;
}
