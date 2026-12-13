import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { LayoutDashboard } from 'lucide-react';
import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';
import { makeQueryClient } from '@/core/api/query-client';
import { can } from '@/core/auth/permissions';
import { businessToday } from '@/core/i18n/format';
import { lookupBusiness } from '@/core/module-system/business-context';
import { EmptyState } from '@/core/ui/empty-state';
import { PageHeader } from '@/core/ui/page-header';
import { DashboardSkeleton } from '@/modules/dealership/dashboard/dashboard-skeleton';
import { DashboardView } from '@/modules/dealership/dashboard/dashboard-view';
import { prefetchDashboard } from '@/modules/dealership/dashboard/prefetch';
import { dealershipManifest } from '@/modules/dealership/manifest';

/**
 * Business dashboard; access is checked in the layout. `report.view` on a dealership business
 * shows today's daily summary; anyone else (no permission, or a future non-dealership business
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

  if (canSeeReports) {
    // The shell and a dashboard-shaped skeleton are sent as soon as the session is known; the
    // figures follow in the same response once the first requests are back (bounded wait, see
    // prefetchDashboard). Without this boundary the whole page waited for the API.
    return (
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardData
          slug={slug}
          businessId={lookup.business.id}
          canCommission={can(lookup.business.permissions, 'commission.view')}
          canCashbook={can(lookup.business.permissions, 'cashbook.view')}
        />
      </Suspense>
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

/**
 * The dashboard's first-paint requests start here, on the server, so the cards can arrive with
 * data instead of waiting for the browser to download, run and then ask (bounded wait; see
 * prefetchDashboard). Rendered inside Suspense, so only this part waits.
 */
async function DashboardData({
  slug,
  businessId,
  canCommission,
  canCashbook,
}: {
  slug: string;
  businessId: string;
  canCommission: boolean;
  canCashbook: boolean;
}) {
  const queryClient = makeQueryClient();
  try {
    await prefetchDashboard(queryClient, {
      slug,
      businessId,
      today: businessToday(),
      canCommission,
      canCashbook,
    });
  } catch {
    // A head start only: the browser fetches whatever the server could not.
  }
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <DashboardView slug={slug} businessId={businessId} />
    </HydrationBoundary>
  );
}
