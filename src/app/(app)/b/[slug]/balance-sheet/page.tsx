import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { BalanceSheetView } from '@/modules/dealership/balance-sheet/balance-sheet-view';
import { PageHeader } from '@/core/ui/page-header';

export default async function BalanceSheetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.balanceSheet');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <BalanceSheetView slug={slug} businessId={gate.business.id} />
    </>
  );
}
