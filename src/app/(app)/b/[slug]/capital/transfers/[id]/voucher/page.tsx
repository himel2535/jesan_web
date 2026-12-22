import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { FundTransferVoucher } from '@/modules/dealership/vouchers/money-vouchers';

export default async function FundTransferVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <FundTransferVoucher slug={slug} businessId={gate.business.id} id={id} />;
}
