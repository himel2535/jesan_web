import { LayoutDashboard } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { can } from '@/core/auth/permissions';
import { lookupBusiness } from '@/core/module-system/business-context';
import { EmptyState } from '@/core/ui/empty-state';
import { PageHeader } from '@/core/ui/page-header';
import { DashboardView } from '@/modules/dealership/dashboard/dashboard-view';
import { dealershipManifest } from '@/modules/dealership/manifest';
import { SalesmanView } from '@/modules/dealership/master-data/territory/salesman-view';

/** A dealership's salesman (a platform-wide role key, not a business's name). */
const SALESMAN_ROLE = 'salesman';

/**
 * Business dashboard; access is checked in the layout. `report.view` on a dealership business
 * shows today's daily summary; a dealership's salesman sees their own work; anyone else (no permission, or a future non-dealership business
 * type) sees the placeholder — this page stays generic, not dealership-only.
 */
export default async function BusinessDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [lookup, t] = await Promise.all([lookupBusiness(slug), getTranslations('business')]);
  if (lookup.status !== 'ok') return null;
  const canSeeReports =
    lookup.business.type === dealershipManifest.type &&
    can(lookup.business.permissions, 'report.view');

  // The page does not wait for any figure: the cards, panels and labels are sent at once and each
  // figure fills in its own place when the browser has it (the owner prefers the frame first).
  if (canSeeReports) return <DashboardView slug={slug} businessId={lookup.business.id} />;
  // A salesman lands on their own work: the month's targets, their customers' dues, and whom to
  // visit first. The figures are the API's, limited to the salesman's areas there.
  if (
    lookup.business.type === dealershipManifest.type &&
    lookup.business.role.key === SALESMAN_ROLE
  ) {
    return (
      <>
        <PageHeader title={lookup.name} />
        <SalesmanView slug={slug} businessId={lookup.business.id} />
      </>
    );
  }

  return (
    <>
      <PageHeader title={lookup.name} />
      <EmptyState
        icon={LayoutDashboard}
        title={t('comingSoonTitle')}
        description={t('dashboardDescription')}
      />
    </>
  );
}
