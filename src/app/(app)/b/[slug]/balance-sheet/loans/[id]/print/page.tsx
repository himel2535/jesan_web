import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { LoanStatement } from '@/modules/dealership/statements/statement-prints';

export default async function LoanStatementPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <LoanStatement slug={slug} businessId={gate.business.id} id={id} />;
}
