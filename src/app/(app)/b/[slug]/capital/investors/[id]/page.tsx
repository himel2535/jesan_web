import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { InvestorDetail } from '@/modules/dealership/capital/investor-detail';

export default async function InvestorPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return <InvestorDetail slug={slug} businessId={gate.business.id} id={id} />;
}
