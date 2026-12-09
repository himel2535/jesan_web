import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalesReport } from '@/modules/dealership/reports/sales-report';

export default async function SalesReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <SalesReport slug={slug} businessId={gate.business.id} />;
}
