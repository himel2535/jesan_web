import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { StockReport } from '@/modules/dealership/reports/stock-report';

export default async function StockReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <StockReport slug={slug} businessId={gate.business.id} />;
}
