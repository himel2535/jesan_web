import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CommissionReport } from '@/modules/dealership/reports/commission-report';

export default async function CommissionReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, { allOf: ['report.view', 'commission.view'] });
  if (!gate.ok) return gate.element;
  return <CommissionReport slug={slug} businessId={gate.business.id} />;
}
