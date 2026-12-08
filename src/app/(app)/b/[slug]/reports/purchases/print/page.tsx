import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PurchasesPrint } from '@/modules/dealership/reports/print/period-prints';

/** The printable sheet of the report: the same gate, period and grouping as its page. */
export default async function PurchasesReportPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, { allOf: ['report.view', 'purchase.view'] });
  if (!gate.ok) return gate.element;
  return <PurchasesPrint slug={slug} businessId={gate.business.id} />;
}
