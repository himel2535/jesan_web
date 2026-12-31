'use client';

import { History } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { useBusinessDay } from '../expenses/shared';
import { Money } from '../master-data/shared/display';
import { ListSkeleton, LoadError } from '../master-data/shared/states';
import { useSalaryHistory } from './api';

/**
 * Every change of this person's agreed pay, newest first: what it became, what it was before,
 * from which day and why (`employee.salary.view`). The first line of all has no "was": that is
 * the amount they started on.
 */
export function SalaryHistory({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const t = useTranslations('dealership.payroll');
  const th = useTranslations('dealership.payroll.history');
  const day = useBusinessDay();
  const isDesktop = useIsDesktop();
  const page = parsePageParam(useSearchParams().get('page'));
  const query = useSalaryHistory(slug, businessId, id, page);

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) {
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }

  const items = query.data.items;

  return (
    <section className="space-y-2">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <History aria-hidden className="size-4" />
        {t('detail.salaryHistory')}
      </h2>
      {items.length === 0 ? (
        <p className="rounded-card border border-border bg-surface px-3 py-2 text-sm text-fg-muted">
          {t('detail.noHistory')}
        </p>
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.head}>
                    <tr>
                      <th scope="col" className={table.th}>
                        {th('effectiveFrom')}
                      </th>
                      <th scope="col" className={table.th}>
                        {th('previousAmount')}
                      </th>
                      <th scope="col" className={table.th}>
                        {th('amount')}
                      </th>
                      <th scope="col" className={table.th}>
                        {th('reason')}
                      </th>
                      <th scope="col" className={table.th}>
                        {th('setBy')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <tr key={row.id} className={table.row}>
                        <td className={cn(table.td, 'whitespace-nowrap')}>
                          {day(row.effectiveFrom)}
                        </td>
                        <td className={table.td}>
                          {row.previousAmount === null ? (
                            <span className="text-fg-muted">{th('first')}</span>
                          ) : (
                            <Money value={row.previousAmount} />
                          )}
                        </td>
                        <td className={table.td}>
                          <Money value={row.amount} className="font-semibold" />
                        </td>
                        <td className={table.td}>{row.reason ?? '—'}</td>
                        <td className={table.td}>{row.createdBy.name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((row) => (
                  <MobileCard
                    key={row.id}
                    title={day(row.effectiveFrom)}
                    meta={row.createdBy.name}
                    facts={[
                      {
                        label: th('amount'),
                        value: <Money value={row.amount} />,
                        emphasis: true,
                        wide: true,
                      },
                      row.previousAmount !== null && {
                        label: th('previousAmount'),
                        value: <Money value={row.previousAmount} />,
                      },
                      row.reason ? { label: th('reason'), value: row.reason, wide: true } : false,
                    ]}
                  />
                ))}
              </CardList>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </section>
  );
}
