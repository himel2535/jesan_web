import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CollectionsPrint } from '@/modules/dealership/statements/list-prints';

export default async function CollectionsPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'collection.view');
  if (!gate.ok) return gate.element;
  return <CollectionsPrint slug={slug} businessId={gate.business.id} />;
}
