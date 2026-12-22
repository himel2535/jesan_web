import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { FundTransfersPrint } from '@/modules/dealership/statements/list-prints';

export default async function FundTransfersPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <FundTransfersPrint slug={slug} businessId={gate.business.id} />;
}
