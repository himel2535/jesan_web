import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CapitalEntriesList } from '@/modules/dealership/capital/entries-list';
import { PageHeader } from '@/core/ui/page-header';
import { ListPrintLink } from '@/modules/dealership/statements/print-link';

export default async function CapitalEntriesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.capital');
  return (
    <>
      <PageHeader
        actions={<ListPrintLink />}
        title={t('entries.title')}
        description={t('entries.description', { business: gate.name })}
      />
      <CapitalEntriesList slug={slug} businessId={gate.business.id} />
    </>
  );
}
