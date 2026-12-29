'use client';

import { UserRound } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { FilterBar, table } from '@/core/ui/list';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { FilterSelect } from '@/core/ui/filter-bar';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { useSrAssignments } from '../api';
import { useNameOf } from '../shared/display';
import { ListSkeleton, LoadError } from '../shared/states';
import { SR_STATUSES, type SrAssignment, type SrStatus } from '../types';

/**
 * Who is and was in charge of which territory or area (`GET sr-assignments`), 10 a page, newest
 * first; `?status=open|ended|all` (default open) and `?page=` in the URL. Assigning and ending
 * happen on the territory tree; this list only reads.
 */
export function SrAssignmentsPanel({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership');
  const format = useFormat();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const raw = search.get('status');
  const status: SrStatus = SR_STATUSES.includes(raw as SrStatus) ? (raw as SrStatus) : 'open';
  const page = parsePageParam(search.get('page'));
  const query = useSrAssignments(slug, businessId, { status, page });
  const day = (value: string) => format.date(`${value}T00:00:00+06:00`);
  const items = query.data?.items ?? [];

  const setStatus = (next: string) => {
    const params = new URLSearchParams(search.toString());
    if (next === 'open') params.delete('status');
    else params.set('status', next);
    params.delete('page');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const place = (a: SrAssignment) => {
    const node = a.area ?? a.territory;
    const level = a.area ? 'area' : 'territory';
    return (
      <>
        <span className="me-1.5 rounded-full border border-border px-2 py-0.5 text-xs text-fg-muted">
          {t('territory.level', { level })}
        </span>
        {node ? nameOf(node) : '—'}
      </>
    );
  };
  const until = (a: SrAssignment) => (a.endsOn ? day(a.endsOn) : t('sr.now'));

  return (
    <div className="space-y-2">
      <FilterBar
        search={
          <div className="flex items-center gap-3">
            <FilterSelect
              id="sr-status"
              chip={false}
              label={t('common.status')}
              value={status}
              onChange={setStatus}
              className="w-full md:w-44"
            >
              {SR_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t('sr.status', { status: s })}
                </option>
              ))}
            </FilterSelect>
            <p className="hidden min-w-64 text-sm text-fg-muted md:block">{t('sr.historyIntro')}</p>
          </div>
        }
      />

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={UserRound}
          title={t('sr.emptyTitle')}
          description={t('sr.emptyDescription')}
        />
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.head}>
                    <tr>
                      <th scope="col" className={table.th}>
                        {t('sr.salesman')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('territory.place')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('sr.since')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('sr.until')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('sr.endReason')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((a) => (
                      <tr key={a.id} className={table.row}>
                        <th scope="row" className={cn(table.td, 'font-medium')}>
                          {a.user.name}
                        </th>
                        <td className={table.td}>{place(a)}</td>
                        <td className={cn(table.td, 'whitespace-nowrap')}>{day(a.startsOn)}</td>
                        <td className={cn(table.td, 'whitespace-nowrap')}>{until(a)}</td>
                        <td className={cn(table.td, 'text-fg-muted')}>{a.endReason ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((a) => (
                  <MobileCard
                    key={a.id}
                    title={a.user.name}
                    meta={place(a)}
                    facts={[
                      { label: t('sr.since'), value: day(a.startsOn) },
                      { label: t('sr.until'), value: until(a) },
                      a.endReason
                        ? { label: t('sr.endReason'), value: a.endReason, wide: true }
                        : null,
                    ]}
                  />
                ))}
              </CardList>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </div>
  );
}
