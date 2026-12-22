import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CommissionVoucher } from '@/modules/dealership/vouchers/money-vouchers';

export default async function CommissionVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'commission.view');
  if (!gate.ok) return gate.element;
  return <CommissionVoucher slug={slug} businessId={gate.business.id} id={id} />;
}
