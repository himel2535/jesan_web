import { getTranslations } from 'next-intl/server';
import { CustomersTabs } from '@/modules/dealership/master-data/customers/customers-tabs';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SrAssignmentsPanel } from '@/modules/dealership/master-data/territory/sr-assignments-panel';
import { PageHeader } from '@/core/ui/page-header';
import { can } from '@/core/auth/permissions';
import { SalesmenCards } from '@/modules/dealership/master-data/territory/salesmen-cards';

export default async function SalesmenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'territory.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.customers');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <CustomersTabs slug={slug} />
      {/* Each salesman's page opens from a card; the charge history stays below. */}
      {can(gate.business.permissions, 'sr.performance.view') ? (
        <div className="mb-3">
          <SalesmenCards slug={slug} businessId={gate.business.id} />
        </div>
      ) : null}
      <h2 className="mb-1.5 text-base font-semibold">{t('chargeHistory')}</h2>
      <SrAssignmentsPanel slug={slug} businessId={gate.business.id} />
    </>
  );
}
