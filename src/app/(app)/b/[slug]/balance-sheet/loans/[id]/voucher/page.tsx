import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { LoanVoucher } from '@/modules/dealership/vouchers/money-vouchers';

export default async function LoanVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <LoanVoucher slug={slug} businessId={gate.business.id} id={id} />;
}
