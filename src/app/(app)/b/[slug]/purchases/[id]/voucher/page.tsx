import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PurchaseVoucher } from '@/modules/dealership/vouchers/purchase-vouchers';

export default async function PurchaseVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'purchase.view');
  if (!gate.ok) return gate.element;
  return <PurchaseVoucher slug={slug} businessId={gate.business.id} id={id} />;
}
