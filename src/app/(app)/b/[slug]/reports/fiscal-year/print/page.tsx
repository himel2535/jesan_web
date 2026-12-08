import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { FiscalYearPrint } from '@/modules/dealership/reports/print/snapshot-prints';

/** The printable sheet of the report: the same gate, period and grouping as its page. */
export default async function FiscalYearReportPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <FiscalYearPrint slug={slug} businessId={gate.business.id} />;
}
