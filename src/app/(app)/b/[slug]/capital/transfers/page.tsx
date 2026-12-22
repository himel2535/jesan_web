import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { TransfersList } from '@/modules/dealership/capital/transfers-list';
import { PageHeader } from '@/core/ui/page-header';
import { ListPrintLink } from '@/modules/dealership/statements/print-link';

export default async function TransfersPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.capital');
  return (
    <>
      <PageHeader
        actions={<ListPrintLink />}
        title={t('transfers.title')}
        description={t('transfers.description', { business: gate.name })}
      />
      <TransfersList slug={slug} businessId={gate.business.id} />
    </>
  );
}
