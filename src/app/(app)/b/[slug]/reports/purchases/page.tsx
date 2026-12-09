import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PurchasesReport } from '@/modules/dealership/reports/purchases-report';

export default async function PurchasesReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, { allOf: ['report.view', 'purchase.view'] });
  if (!gate.ok) return gate.element;
  return <PurchasesReport slug={slug} businessId={gate.business.id} />;
}
