import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CollectionReceipt } from '@/modules/dealership/sales/print/collection-receipt';

export default async function CollectionReceiptPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'collection.view');
  if (!gate.ok) return gate.element;
  return <CollectionReceipt slug={slug} businessId={gate.business.id} id={id} />;
}
