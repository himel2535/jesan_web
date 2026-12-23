import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { OwnPartyReport } from '@/modules/dealership/reports/party-print';

export default async function CustomerStatementPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'customer.due.view');
  if (!gate.ok) return gate.element;
  return <OwnPartyReport slug={slug} businessId={gate.business.id} kind="customer" id={id} />;
}
