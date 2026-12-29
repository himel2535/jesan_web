import { getTranslations } from 'next-intl/server';
import { can } from '@/core/auth/permissions';
import { Forbidden } from '@/core/ui/forbidden';
import { PageHeader } from '@/core/ui/page-header';
import { CustomersTabs } from '@/modules/dealership/master-data/customers/customers-tabs';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalesmanView } from '@/modules/dealership/master-data/territory/salesman-view';
import { SrTargetsPanel } from '@/modules/dealership/master-data/territory/sr-targets-panel';

/** The role key of a salesman (SR): a platform-wide role, not a business's name. */
const SALESMAN_ROLE = 'salesman';

/**
 * Salesmen's monthly targets: every salesman's month for `sr.performance.view`, a salesman's own
 * month for them; nobody else (403). UI convenience only: the API checks again.
 */
export default async function SrTargetsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'customer.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.customers');
  const team = can(gate.business.permissions, 'sr.performance.view');
  const mine = !team && gate.business.role.key === SALESMAN_ROLE;
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <CustomersTabs slug={slug} />
      {team ? (
        <SrTargetsPanel slug={slug} businessId={gate.business.id} />
      ) : mine ? (
        <SalesmanView slug={slug} businessId={gate.business.id} />
      ) : (
        <Forbidden />
      )}
    </>
  );
}
