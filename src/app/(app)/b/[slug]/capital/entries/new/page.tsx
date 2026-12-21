import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CapitalEntryForm } from '@/modules/dealership/capital/entry-form';
import { PageHeader } from '@/core/ui/page-header';

export default async function NewCapitalEntryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.manage');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.capital');
  return (
    <>
      <PageHeader title={t('entries.newTitle')} description={t('entries.newSubtitle')} />
      <CapitalEntryForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
