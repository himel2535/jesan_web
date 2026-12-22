import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { MethodTransfersList } from '@/modules/dealership/capital/method-transfers-list';
import { PageHeader } from '@/core/ui/page-header';
import { ListPrintLink } from '@/modules/dealership/statements/print-link';

export default async function MethodTransfersPage({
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
        title={t('methodTransfers.title')}
        description={t('methodTransfers.description', { business: gate.name })}
      />
      <MethodTransfersList slug={slug} businessId={gate.business.id} />
    </>
  );
}
