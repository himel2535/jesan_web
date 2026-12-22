import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CapitalPrint } from '@/modules/dealership/statements/list-prints';

export default async function CapitalPrintPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <CapitalPrint slug={slug} businessId={gate.business.id} />;
}
