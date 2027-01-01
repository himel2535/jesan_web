import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PurchaseReturnDetail } from '@/modules/dealership/purchases/returns/purchase-return-detail';

export default async function PurchaseReturnPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'purchase.return.view');
  if (!gate.ok) return gate.element;
  return <PurchaseReturnDetail slug={slug} businessId={gate.business.id} id={id} />;
}
