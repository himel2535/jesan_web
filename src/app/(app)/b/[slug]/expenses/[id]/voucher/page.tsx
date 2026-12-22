import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { ExpenseVoucher } from '@/modules/dealership/vouchers/money-vouchers';

export default async function ExpenseVoucherPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'expense.view');
  if (!gate.ok) return gate.element;
  return <ExpenseVoucher slug={slug} businessId={gate.business.id} id={id} />;
}
