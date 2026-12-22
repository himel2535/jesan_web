import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { StatementView } from '@/modules/dealership/bank-accounts/statement-view';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { ListPrintLink } from '@/modules/dealership/statements/print-link';

export default async function AccountStatementPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'cashbook.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.bankAccounts.statement');
  return (
    <>
      <PageHeader actions={<ListPrintLink />} title={t('title')} />
      <StatementView slug={slug} businessId={gate.business.id} accountId={id} />
    </>
  );
}
