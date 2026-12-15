import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SupplierForm } from '@/modules/dealership/master-data/suppliers/supplier-form';
import { PageHeader } from '@/core/ui/page-header';

export default async function NewSupplierPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'supplier.manage');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.suppliers');
  return (
    <>
      <PageHeader title={t('newTitle')} description={t('newSubtitle')} />
      <SupplierForm slug={slug} businessId={gate.business.id} />
    </>
  );
}
