import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CombinedReport } from '@/modules/dealership/reports/combined-report';

export default async function CombinedReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <CombinedReport slug={slug} businessId={gate.business.id} />;
}
