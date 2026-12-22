import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { LoanDetailView } from '@/modules/dealership/balance-sheet/loans';
import { PageHeader } from '@/core/ui/page-header';

export default async function LoanPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.balanceSheet');
  return (
    <>
      <PageHeader
        title={t('loans.title')}
        description={t('loans.description', { business: gate.name })}
      />
      <LoanDetailView slug={slug} businessId={gate.business.id} id={id} />
    </>
  );
}
