import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SupplierPaymentDetail } from '@/modules/dealership/purchases/supplier-payment-detail';

export default async function SupplierPaymentDetailPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'supplier.payment.view');
  if (!gate.ok) return gate.element;
  return <SupplierPaymentDetail slug={slug} businessId={gate.business.id} id={id} />;
}
