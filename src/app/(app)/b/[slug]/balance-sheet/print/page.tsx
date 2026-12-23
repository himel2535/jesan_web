import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { BalanceSheetPrint } from '@/modules/dealership/balance-sheet/balance-sheet-print';

export default async function BalanceSheetPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <BalanceSheetPrint slug={slug} businessId={gate.business.id} />;
}
