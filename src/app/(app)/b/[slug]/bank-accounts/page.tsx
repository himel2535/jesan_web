import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { BankAccountsView } from '@/modules/dealership/bank-accounts/accounts-view';
import { dealershipPage } from '@/modules/dealership/master-data/guard';

export default async function BankAccountsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, {
    anyOf: ['cashbook.view', 'payment.account.manage'],
  });
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.bankAccounts');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <BankAccountsView slug={slug} businessId={gate.business.id} />
    </>
  );
}
