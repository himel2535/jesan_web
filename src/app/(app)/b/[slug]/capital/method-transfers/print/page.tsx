import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { MethodTransfersPrint } from '@/modules/dealership/statements/list-prints';

export default async function MethodTransfersPrintPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <MethodTransfersPrint slug={slug} businessId={gate.business.id} />;
}
