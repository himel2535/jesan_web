import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { MethodTransferForm } from '@/modules/dealership/capital/method-transfer-form';
import { PageHeader } from '@/core/ui/page-header';

export default async function NewMethodTransferPage({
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
      <PageHeader
        title={t('methodTransfers.newTitle')}
        description={t('methodTransfers.newSubtitle')}
      />
      <MethodTransferForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
