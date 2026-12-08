import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { DeliveryInvoice } from '@/modules/dealership/sales/print/delivery-invoice';

export default async function DeliveryInvoicePage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'delivery.view');
  if (!gate.ok) return gate.element;
  return <DeliveryInvoice slug={slug} businessId={gate.business.id} id={id} />;
}
