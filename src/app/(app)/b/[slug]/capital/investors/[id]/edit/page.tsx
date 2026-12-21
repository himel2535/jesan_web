import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { InvestorEdit } from '@/modules/dealership/capital/investor-edit';
import { PageHeader } from '@/core/ui/page-header';

export default async function EditInvestorPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.manage');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.capital.investors');
  return (
    <>
      <PageHeader title={t('editTitle')} description={t('editSubtitle')} />
      <InvestorEdit slug={slug} businessId={gate.business.id} id={id} />
    </>
  );
}
