import { SupplierEdit } from '@/modules/dealership/master-data/suppliers/supplier-detail';
import { dealershipPage } from '@/modules/dealership/master-data/guard';

export default async function EditSupplierPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'supplier.manage');
  if (!gate.ok) return gate.element;
  return <SupplierEdit slug={slug} businessId={gate.business.id} id={id} />;
}
