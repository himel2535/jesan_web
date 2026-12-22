import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SupplierStatement } from '@/modules/dealership/statements/statement-prints';

export default async function SupplierStatementPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'supplier.due.view');
  if (!gate.ok) return gate.element;
  return <SupplierStatement slug={slug} businessId={gate.business.id} id={id} />;
}
