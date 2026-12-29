import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/core/ui/page-header';
import { CustomersTabs } from '@/modules/dealership/master-data/customers/customers-tabs';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { SalesmanView } from '@/modules/dealership/master-data/territory/salesman-view';

/**
 * One salesman's page (`sr.performance.view`): their month, their customers added up and those
 * customers with the biggest due first. UI convenience only: the API checks again.
 */
export default async function SalesmanPage({
  params,
}: {
  params: Promise<{ slug: string; userId: string }>;
}) {
  const { slug, userId } = await params;
  const gate = await dealershipPage(slug, 'sr.performance.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.customers');
  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <CustomersTabs slug={slug} />
      <Link
        href={`/b/${encodeURIComponent(slug)}/customers/salesmen`}
        prefetch={false}
        className="mb-1.5 inline-flex min-h-10 items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        <ChevronLeft aria-hidden className="size-4" />
        {t('backToSalesmen')}
      </Link>
      <SalesmanView slug={slug} businessId={gate.business.id} userId={userId} />
    </>
  );
}
