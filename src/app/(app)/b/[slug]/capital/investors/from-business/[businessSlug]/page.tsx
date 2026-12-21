import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { BusinessInvestorDetail } from '@/modules/dealership/capital/investor-detail';

export default async function BusinessInvestorPage({
  params,
}: {
  params: Promise<{ slug: string; businessSlug: string }>;
}) {
  const { slug, businessSlug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return (
    <BusinessInvestorDetail slug={slug} businessId={gate.business.id} businessSlug={businessSlug} />
  );
}
