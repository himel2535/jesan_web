import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { FiscalYearReport } from '@/modules/dealership/reports/fiscal-year-report';

export default async function FiscalYearReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <FiscalYearReport slug={slug} businessId={gate.business.id} />;
}
