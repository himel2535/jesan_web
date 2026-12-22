import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { DeliveriesPrint } from '@/modules/dealership/statements/list-prints';

export default async function DeliveriesPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'delivery.view');
  if (!gate.ok) return gate.element;
  return <DeliveriesPrint slug={slug} businessId={gate.business.id} />;
}
