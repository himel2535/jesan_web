import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CapitalVoucher } from '@/modules/dealership/vouchers/money-vouchers';

export default async function CapitalVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <CapitalVoucher slug={slug} businessId={gate.business.id} id={id} />;
}
