import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CommissionPrint } from '@/modules/dealership/reports/print/period-prints';

/** The printable sheet of the report: the same gate, period and grouping as its page. */
export default async function CommissionReportPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, { allOf: ['report.view', 'commission.view'] });
  if (!gate.ok) return gate.element;
  return <CommissionPrint slug={slug} businessId={gate.business.id} />;
}
