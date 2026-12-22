import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CustomerStatement } from '@/modules/dealership/statements/statement-prints';

export default async function CustomerStatementPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'customer.due.view');
  if (!gate.ok) return gate.element;
  return <CustomerStatement slug={slug} businessId={gate.business.id} id={id} />;
}
