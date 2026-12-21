import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CapitalEntryDetail } from '@/modules/dealership/capital/entry-detail';

export default async function CapitalEntryPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <CapitalEntryDetail slug={slug} businessId={gate.business.id} id={id} />;
}
