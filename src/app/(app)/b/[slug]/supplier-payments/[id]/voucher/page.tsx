import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SupplierPaymentVoucher } from '@/modules/dealership/vouchers/purchase-vouchers';

export default async function SupplierPaymentVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'supplier.payment.view');
  if (!gate.ok) return gate.element;
  return <SupplierPaymentVoucher slug={slug} businessId={gate.business.id} id={id} />;
}
