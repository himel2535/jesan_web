'use client';

import { Store } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Breadcrumbs, DetailHero, DetailPage } from '@/core/ui/detail-page';
import { PageHeader } from '@/core/ui/page-header';
import { Skeleton } from '@/core/ui/skeleton';
import { useCustomer } from '../../master-data/api';
import { ActivePill, useNameOf } from '../../master-data/shared/display';

/**
 * The top of a customer's Ledger and Activity tabs: the same breadcrumb and hero as the
 * customer's details page (same cached query), then the tabs. If the customer cannot be read,
 * the page still has its plain title.
 */
export function CustomerHeader({
  slug,
  businessId,
  customerId,
  page,
  tabs,
}: {
  slug: string;
  businessId: string;
  customerId: string;
  /** This tab's name (the last breadcrumb). */
  page: string;
  tabs: ReactNode;
}) {
  const t = useTranslations('dealership');
  const nameOf = useNameOf();
  const query = useCustomer(slug, businessId, customerId);
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/customers`;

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
        <div aria-busy="true" className="space-y-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-20 w-full rounded-card" />
        </div>
      ) : (
        <>
          <Breadcrumbs
            homeHref={home}
            items={[
              { label: t('nav.customers'), href: base },
              { label: nameOf(query.data), href: `${base}/${encodeURIComponent(customerId)}` },
              { label: page },
            ]}
          />
          <DetailHero
            icon={<Store />}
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
