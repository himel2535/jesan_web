import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { LoanForm } from '@/modules/dealership/balance-sheet/loans';
import { PageHeader } from '@/core/ui/page-header';

export default async function NewLoanPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'capital.manage');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.balanceSheet');
  return (
    <>
      <PageHeader
        title={t('loans.newTitle')}
        description={t('loans.description', { business: gate.name })}
      />
      <LoanForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
