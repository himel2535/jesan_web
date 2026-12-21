import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { InvestorForm } from '@/modules/dealership/capital/investor-form';
import { PageHeader } from '@/core/ui/page-header';

export default async function NewInvestorPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.manage');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.capital.investors');
  return (
    <>
      <PageHeader title={t('newTitle')} description={t('newSubtitle')} />
      <InvestorForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
