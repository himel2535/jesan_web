import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CashBookPrint } from '@/modules/dealership/statements/list-prints';

export default async function CashBookPrintPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'cashbook.view');
  if (!gate.ok) return gate.element;
  return <CashBookPrint slug={slug} businessId={gate.business.id} />;
}
