import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { LedgerVoucher } from '@/modules/dealership/vouchers/money-vouchers';

export default async function LedgerVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'ledger.view');
  if (!gate.ok) return gate.element;
  return <LedgerVoucher slug={slug} businessId={gate.business.id} id={id} />;
}
