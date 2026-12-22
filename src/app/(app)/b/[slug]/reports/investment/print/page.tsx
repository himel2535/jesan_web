import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { InvestmentPrint } from '@/modules/dealership/reports/investment-report';

export default async function InvestmentPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, { allOf: ['report.view', 'capital.view'] });
  if (!gate.ok) return gate.element;
  return <InvestmentPrint slug={slug} businessId={gate.business.id} />;
}
