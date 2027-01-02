import { RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { can } from '@/core/auth/permissions';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { startPurchases } from '@/modules/dealership/purchases/early-server';
import { PurchasesList } from '@/modules/dealership/purchases/purchases-list';
import { PageHeader } from '@/core/ui/page-header';

export default async function PurchasesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const [gate, early] = await Promise.all([
    dealershipPage(slug, 'purchase.view'),
    startPurchases(slug, searchParams),
  ]);
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.purchases');
  const tn = await getTranslations('dealership.nav');
  const canSeeReturns = can(gate.business.permissions, 'purchase.return.view');
  return (
    <>
      <PageHeader
        title={t('title')}
        description={t('description', { business: gate.name })}
        actions={
          canSeeReturns ? (
            <Link
              href={`/b/${encodeURIComponent(slug)}/purchase-returns`}
              prefetch={false}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-fg hover:bg-surface-muted"
            >
              <RotateCcw aria-hidden className="size-4" />
              {tn('purchaseReturns')}
            </Link>
          ) : null
        }
      />
      <PurchasesList slug={slug} businessId={gate.business.id} early={early} />
    </>
  );
}
