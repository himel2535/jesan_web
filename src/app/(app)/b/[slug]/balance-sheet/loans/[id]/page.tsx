import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { LoanDetailView } from '@/modules/dealership/balance-sheet/loans';
import { PageHeader } from '@/core/ui/page-header';
import { StatementPrintLink } from '@/modules/dealership/statements/print-link';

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
        actions={
          <StatementPrintLink
            href={`/b/${encodeURIComponent(slug)}/balance-sheet/loans/${id}/print`}
          />
        }
        title={t('loans.title')}
        description={t('loans.description', { business: gate.name })}
      />
      <LoanDetailView slug={slug} businessId={gate.business.id} id={id} />
    </>
  );
}
