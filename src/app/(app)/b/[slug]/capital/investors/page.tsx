import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { InvestorsList } from '@/modules/dealership/capital/investors-list';
import { PageHeader } from '@/core/ui/page-header';

export default async function InvestorsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.capital.investors');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <InvestorsList slug={slug} businessId={gate.business.id} />
    </>
  );
}
