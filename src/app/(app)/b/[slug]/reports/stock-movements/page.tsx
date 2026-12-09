import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { StockMovementsReport } from '@/modules/dealership/reports/stock-movements-report';

export default async function StockMovementsReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <StockMovementsReport slug={slug} businessId={gate.business.id} />;
}
