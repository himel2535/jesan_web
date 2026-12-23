'use client';

import { Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Breadcrumbs, DetailHero, DetailPage } from '@/core/ui/detail-page';
import { PageHeader } from '@/core/ui/page-header';
import { Skeleton } from '@/core/ui/skeleton';
import { useSupplier } from '../api';
import { ActivePill, useNameOf } from '../shared/display';

/**
 * The top of a supplier's Ledger tab: the same breadcrumb and hero as the supplier's details
 * page (same cached query), then the tabs. If the supplier cannot be read, the page still has
 * its plain title.
 */
export function SupplierHeader({
  slug,
  businessId,
  supplierId,
  page,
  tabs,
}: {
  slug: string;
  businessId: string;
  supplierId: string;
  /** This tab's name (the last breadcrumb). */
  page: string;
  tabs: ReactNode;
}) {
  const t = useTranslations('dealership');
  const nameOf = useNameOf();
  const query = useSupplier(slug, businessId, supplierId);
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/suppliers`;

  if (query.isError) {
    return (
      <>
        <PageHeader title={page} />
        {tabs}
      </>
    );
  }
  return (
    <DetailPage>
      {query.isPending ? (
        <div aria-busy="true" className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-20 w-full rounded-card" />
        </div>
      ) : (
        <>
          <Breadcrumbs
            homeHref={home}
            items={[
              { label: t('nav.suppliers'), href: base },
              { label: nameOf(query.data), href: `${base}/${encodeURIComponent(supplierId)}` },
              { label: page },
            ]}
          />
          <DetailHero
            icon={<Truck />}
            title={nameOf(query.data)}
            subtitle={
              <>
                {page} · <span className="font-mono">{query.data.code}</span>
              </>
            }
            status={<ActivePill active={query.data.isActive} />}
          />
        </>
      )}
      {tabs}
    </DetailPage>
  );
}
