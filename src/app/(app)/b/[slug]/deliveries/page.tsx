import { RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { can } from '@/core/auth/permissions';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { DeliveriesList } from '@/modules/dealership/sales/deliveries/deliveries-list';
import { PageHeader } from '@/core/ui/page-header';

/** `delivery.view` only: a salesman sees deliveries inside their own order, not as a list. */
export default async function DeliveriesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'delivery.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.sales.deliveries');
  const tn = await getTranslations('dealership.nav');
  const canSeeReturns = can(gate.business.permissions, 'sales.return.view');
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description', { business: gate.name })}
        actions={
          canSeeReturns ? (
            <Link
              href={`/b/${encodeURIComponent(slug)}/sales-returns`}
              prefetch={false}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-fg hover:bg-surface-muted"
            >
              <RotateCcw aria-hidden className="size-4" />
              {tn('salesReturns')}
            </Link>
          ) : null
        }
      />
      <DeliveriesList slug={slug} businessId={gate.business.id} />
    </>
  );
}
