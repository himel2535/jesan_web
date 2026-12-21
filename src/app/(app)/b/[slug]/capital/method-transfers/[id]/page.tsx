import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { MethodTransferDetail } from '@/modules/dealership/capital/method-transfer-detail';

export default async function MethodTransferPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <MethodTransferDetail slug={slug} businessId={gate.business.id} id={id} />;
}
