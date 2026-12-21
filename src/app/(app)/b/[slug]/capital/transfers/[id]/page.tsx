import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { TransferDetail } from '@/modules/dealership/capital/transfer-detail';

export default async function TransferPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <TransferDetail slug={slug} businessId={gate.business.id} id={id} />;
}
