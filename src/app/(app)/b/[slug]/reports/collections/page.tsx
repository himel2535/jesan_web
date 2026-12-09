import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CollectionsReport } from '@/modules/dealership/reports/collections-report';

export default async function CollectionsReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <CollectionsReport slug={slug} businessId={gate.business.id} />;
}
