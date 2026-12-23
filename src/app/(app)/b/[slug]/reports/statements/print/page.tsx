import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PartyReportPrint } from '@/modules/dealership/reports/party-print';

export default async function PartyReportPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <PartyReportPrint slug={slug} businessId={gate.business.id} />;
}
