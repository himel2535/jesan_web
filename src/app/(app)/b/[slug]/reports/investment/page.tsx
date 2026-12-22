import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { InvestmentReport } from '@/modules/dealership/reports/investment-report';

export default async function InvestmentReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, { allOf: ['report.view', 'capital.view'] });
  if (!gate.ok) return gate.element;
  return <InvestmentReport slug={slug} businessId={gate.business.id} />;
}
