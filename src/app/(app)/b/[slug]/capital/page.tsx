import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { FundOverview } from '@/modules/dealership/capital/fund-overview';
import { PageHeader } from '@/core/ui/page-header';

export default async function CapitalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) {
    // Someone with only the opening-balance permission lands on their one tab.
    const opening = await dealershipPage(slug, {
      anyOf: ['opening.balance.view', 'opening.balance.manage'],
    });
    if (opening.ok) redirect(`/b/${encodeURIComponent(slug)}/capital/opening-balance`);
    return gate.element;
  }
  const t = await getTranslations('dealership.capital');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <FundOverview slug={slug} businessId={gate.business.id} />
    </>
  );
}
