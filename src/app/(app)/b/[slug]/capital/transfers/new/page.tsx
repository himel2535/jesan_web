import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { TransferForm } from '@/modules/dealership/capital/transfer-form';
import { PageHeader } from '@/core/ui/page-header';

export default async function NewTransferPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.manage');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.capital');
  return (
    <>
      <PageHeader title={t('transfers.newTitle')} description={t('transfers.newSubtitle')} />
      <TransferForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
