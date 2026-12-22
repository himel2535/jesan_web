import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { LoanRepaymentVoucher } from '@/modules/dealership/vouchers/money-vouchers';

export default async function LoanRepaymentVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string; repaymentId: string }>;
}) {
  const { slug, id, repaymentId } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return (
    <LoanRepaymentVoucher
      slug={slug}
      businessId={gate.business.id}
      id={id}
      repaymentId={repaymentId}
    />
  );
}
