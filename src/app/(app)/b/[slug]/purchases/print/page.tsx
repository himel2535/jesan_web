import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PurchasesPrint } from '@/modules/dealership/statements/list-prints';

export default async function PurchasesPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'purchase.view');
  if (!gate.ok) return gate.element;
  return <PurchasesPrint slug={slug} businessId={gate.business.id} />;
}
