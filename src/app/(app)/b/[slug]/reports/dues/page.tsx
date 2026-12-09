import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { DuesReport } from '@/modules/dealership/reports/dues-report';

export default async function DuesReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <DuesReport slug={slug} businessId={gate.business.id} />;
}
