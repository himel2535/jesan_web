import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CombinedPrint } from '@/modules/dealership/reports/print/combined-print';

/** The printable sheet of the report: the same gate, period and grouping as its page. */
export default async function CombinedReportPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <CombinedPrint slug={slug} businessId={gate.business.id} />;
}
