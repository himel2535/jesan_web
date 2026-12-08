import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CustomerLedger } from '@/modules/dealership/sales/customer/ledger';
import { CustomerHeader } from '@/modules/dealership/sales/customer/customer-header';
import { CustomerTabs } from '@/modules/dealership/sales/customer/customer-tabs';

export default async function CustomerLedgerPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'customer.due.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.sales.ledger');
  return (
    <>
      <CustomerHeader
        slug={slug}
        businessId={gate.business.id}
        customerId={id}
        page={t('title')}
        tabs={<CustomerTabs slug={slug} customerId={id} business={gate.business} />}
      />
      <CustomerLedger slug={slug} businessId={gate.business.id} customerId={id} />
    </>
  );
}
