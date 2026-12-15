import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SupplierHeader } from '@/modules/dealership/master-data/suppliers/supplier-header';
import { SupplierLedger } from '@/modules/dealership/master-data/suppliers/supplier-ledger';
import { SupplierTabs } from '@/modules/dealership/master-data/suppliers/supplier-tabs';

export default async function SupplierLedgerPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const gate = await dealershipPage(slug, 'supplier.due.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.purchases.ledger');
  return (
    <>
      <SupplierHeader
        slug={slug}
        businessId={gate.business.id}
        supplierId={id}
        page={t('title')}
        tabs={<SupplierTabs slug={slug} supplierId={id} business={gate.business} />}
      />
      <SupplierLedger slug={slug} businessId={gate.business.id} supplierId={id} />
    </>
  );
}
