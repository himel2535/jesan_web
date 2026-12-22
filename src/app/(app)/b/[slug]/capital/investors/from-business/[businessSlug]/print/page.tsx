import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { BusinessInvestorStatement } from '@/modules/dealership/statements/statement-prints';

export default async function BusinessInvestorStatementPage({
  params,
}: {
  params: Promise<{ slug: string; businessSlug: string }>;
}) {
  const { slug, businessSlug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  return (
    <BusinessInvestorStatement
      slug={slug}
      businessId={gate.business.id}
      businessSlug={businessSlug}
    />
  );
}
