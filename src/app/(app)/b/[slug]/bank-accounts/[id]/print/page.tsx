import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { AccountStatementPrint } from '@/modules/dealership/statements/statement-prints';

export default async function AccountStatementPrintPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'cashbook.view');
  if (!gate.ok) return gate.element;
  return <AccountStatementPrint slug={slug} businessId={gate.business.id} id={id} />;
}
