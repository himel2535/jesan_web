'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { Avatar } from '@/core/ui/avatar';
import { cn } from '@/core/ui/cn';
import { useSrPerformance } from '../api';
import { Money } from '../shared/display';
import { LoadError } from '../shared/states';
import { Progress, useUnitNames } from './unit-targets';

/**
 * Every salesman as a card (`sr.performance.view`): customers, what they owe now and this
 * month's sales against the target; a card opens the salesman's page. The first 10 by name; the
 * Targets tab pages through more.
 */
export function SalesmenCards({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.salesmenCards');
  const format = useFormat();
  const query = useSrPerformance(slug, businessId, { page: 1 });
  const { nameOf } = useUnitNames(slug, businessId);
  const base = `/b/${encodeURIComponent(slug)}/customers`;

  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const items = query.data?.items ?? [];
  if (query.isSuccess && items.length === 0) return null;

  return (
    <section aria-labelledby="salesmen-cards" className="space-y-1.5">
      <h2 id="salesmen-cards" className="text-base font-semibold">
        {t('title')}
      </h2>
      <ul
        className="dash-scope grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3"
        aria-busy={query.isFetching}
      >
        {query.isPending
          ? Array.from({ length: 3 }, (_, i) => (
              <li
                key={i}
                aria-hidden
                className="h-32 animate-pulse rounded-card border border-border bg-surface motion-reduce:animate-none"
              />
            ))
          : items.map((row) => (
              <li key={row.user.id}>
                <Link
                  href={`${base}/salesmen/${encodeURIComponent(row.user.id)}`}
                  prefetch={false}
                  aria-label={t('open', { name: row.user.name })}
                  className="dash-tile group flex h-full flex-col gap-1.5 rounded-card border border-[var(--dash-blue-card-border)] bg-[var(--dash-blue-card-bg)] p-2 hover:shadow-md"
                >
                  <span className="flex items-center gap-2">
                    <Avatar name={row.user.name} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{row.user.name}</span>
                      <span className="block text-xs text-fg-muted">
                        {t('customers', { count: row.customerCount })}
                      </span>
                    </span>
                    <ChevronRight
                      aria-hidden
                      className="size-4 text-fg-muted transition-transform group-hover:translate-x-0.5"
                    />
                  </span>
                  {row.dueAmount !== undefined ? (
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm text-fg-muted">{t('due')}</span>
                      <span className="text-right">
                        <Money value={row.dueAmount} className="text-lg font-bold" />
                        <span className="block text-xs text-fg-muted">
                          {t('owing', { count: row.dueCustomerCount ?? 0 })}
                        </span>
                      </span>
                    </span>
                  ) : null}
                  {/* The main target first: each unit delivered against its target. */}
                  {row.units.map((line) => {
                    const unit = nameOf(line.unitKey);
                    return (
                      <span key={line.unitKey} className="block">
                        <span className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="text-fg-muted">{t('unitDelivered', { unit })}</span>
                          <span className="font-semibold tabular-nums">
                            {format.quantity(line.delivered)}
                            {line.target !== null ? (
                              <span className="font-normal text-fg-muted">
                                {' / '}
                                {format.quantity(line.target)}
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <Progress
                          value={line.progress}
                          label={t('unitProgress', { name: row.user.name, unit })}
                        />
                      </span>
                    );
                  })}
                  <span className="mt-auto">
                    <span className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-fg-muted">{t('sales')}</span>
                      <Money value={row.salesAmount} className="font-semibold" />
                    </span>
                    {row.salesProgress !== null ? (
                      <Progress
                        value={row.salesProgress}
                        label={t('salesProgress', { name: row.user.name })}
                      />
                    ) : row.target ? null : (
                      <span className={cn('block text-xs text-fg-muted')}>{t('noTarget')}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
      </ul>
      {query.data && query.data.total > items.length ? (
        <Link
          href={`${base}/targets`}
          prefetch={false}
          className="inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline"
        >
          {t('more', { count: format.number(query.data.total) })}
        </Link>
      ) : null}
    </section>
  );
}
