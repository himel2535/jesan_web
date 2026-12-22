import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { LoansList } from '@/modules/dealership/balance-sheet/loans';
import { PageHeader } from '@/core/ui/page-header';

export default async function LoansPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.balanceSheet');
  return (
    <>
      <PageHeader
        title={t('loans.title')}
        description={t('loans.description', { business: gate.name })}
      />
      <LoansList slug={slug} businessId={gate.business.id} />
    </>
  );
}
