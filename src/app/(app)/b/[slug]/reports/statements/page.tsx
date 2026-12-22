import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PartyStatements } from '@/modules/dealership/reports/party-statements';

export default async function PartyStatementsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  return <PartyStatements slug={slug} businessId={gate.business.id} />;
}
