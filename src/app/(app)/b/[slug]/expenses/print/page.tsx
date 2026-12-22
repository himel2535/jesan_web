import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { ExpensesPrint } from '@/modules/dealership/statements/list-prints';

export default async function ExpensesPrintPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'expense.view');
  if (!gate.ok) return gate.element;
  return <ExpensesPrint slug={slug} businessId={gate.business.id} />;
}
