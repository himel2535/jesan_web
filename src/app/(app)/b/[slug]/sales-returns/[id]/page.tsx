import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalesReturnDetail } from '@/modules/dealership/sales/returns/sales-return-detail';

export default async function SalesReturnPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'sales.return.view');
  if (!gate.ok) return gate.element;
  return <SalesReturnDetail slug={slug} businessId={gate.business.id} id={id} />;
}
