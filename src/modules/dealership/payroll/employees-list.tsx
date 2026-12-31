'use client';

import { IdCard } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { FilterSelect } from '@/core/ui/filter-bar';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { ActiveBadge, Money, StatusBadge, useNameOf } from '../master-data/shared/display';
import { useSetListParams } from '../master-data/shared/list-params';
import { ListToolbar } from '../master-data/shared/list-toolbar';
import { DetailsLink, RowActions } from '../master-data/shared/row-actions';
import { ListEmpty, ListSkeleton, LoadError, Notice } from '../master-data/shared/states';
import { useBusinessDay } from '../expenses/shared';
import { useDesignations, useEmployees, useSetEmployeeActive } from './api';
import { EmployeeSummaryCards } from './summary-cards';
import { useEmployeeRequestTarget } from './correction';
import type { Employee, EmployeeFilters } from './types';

/** The agreed pay is a column only with `employee.salary.view` AND when the API sent it. */
export function hasSalary(e: Employee): e is Employee & { monthlySalary: string } {
  return e.monthlySalary !== undefined;
}

const SORTS = ['newest', 'name'] as const;

/** `?search=&active=&designation=&sort=&page=`, as the list reads it from the URL. */
function useEmployeeFilters(): EmployeeFilters & { designationId?: string } {
  const p = useSearchParams();
  const active = p.get('active');
  const sort = p.get('sort');
  return {
    search: p.get('search')?.slice(0, 100) || undefined,
    designationId: p.get('designation') || undefined,
    active: active === 'false' || active === 'all' ? active : 'true',
    sort: SORTS.includes(sort as (typeof SORTS)[number])
      ? (sort as (typeof SORTS)[number])
      : undefined,
    page: parsePageParam(p.get('page')),
  };
}

/**
 * The people a business employs, 10 per page, searchable by name, phone and code
 * (`employee.view`). Without `employee.salary.view` there is no pay column at all — the API does
 * not send the field, so there is nothing to hide in the browser.
 */
export function EmployeesList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.payroll');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const isDesktop = useIsDesktop();
  const canManage = useCan('employee.manage');
  const canDeactivate = useCan('employee.deactivate');
  const canSeeSalary = useCan('employee.salary.view');
  const [notice, setNotice] = useState<string | null>(null);
  const filters = useEmployeeFilters();
  const setParams = useSetListParams();
  const query = useEmployees(slug, businessId, filters);
  const designations = useDesignations(slug, businessId, 'all');
  const setActive = useSetEmployeeActive(slug, businessId);
  const requestTargetOf = useEmployeeRequestTarget();
  const base = `/b/${encodeURIComponent(slug)}/employees`;

  const items = query.data?.items ?? [];
  const showSalary = canSeeSalary && items.some(hasSalary);
  const filtered = Boolean(filters.search || filters.active !== 'true' || filters.designationId);

  const actions = (e: Employee, variant?: 'link') => (
    <>
      <DetailsLink href={`${base}/${e.id}`} name={e.name} variant={variant} />
      <RowActions
        name={e.name}
        isActive={e.isActive}
        editHref={canManage ? `${base}/${e.id}/edit` : undefined}
        canDeactivate={canDeactivate}
        onToggleActive={async (reason) => {
          await setActive.mutateAsync({ id: e.id, active: !e.isActive, reason });
          setNotice(tc('statusChanged'));
        }}
        requestTarget={requestTargetOf(e)}
        onRequestSent={setNotice}
      />
    </>
  );

  return (
    <div className="space-y-2">
      <EmployeeSummaryCards slug={slug} businessId={businessId} />
      <ListToolbar
        searchPlaceholder={t('searchPlaceholder')}
        create={canManage ? { label: t('new'), href: `${base}/new` } : null}
        action={
          <Link href={`${base}/designations`} prefetch={false} className={linkButton}>
            <IdCard aria-hidden className="size-4" />
            {t('manageDesignations')}
          </Link>
        }
        clearKeys={['designation', 'sort']}
      >
        {designations.data && designations.data.length > 0 ? (
          <FilterSelect
            id={`${id}-designation`}
            label={t('designation')}
            value={filters.designationId ?? ''}
            onChange={(value) => setParams({ designation: value || undefined })}
          >
            <option value="">{t('designationAll')}</option>
            {designations.data.map((d) => (
              <option key={d.id} value={d.id}>
                {nameOf(d)}
              </option>
            ))}
          </FilterSelect>
        ) : null}
        <FilterSelect
          id={`${id}-sort`}
          label={t('sortLabel')}
          value={filters.sort ?? 'newest'}
          defaultValue="newest"
          onChange={(value) => setParams({ sort: value === 'newest' ? undefined : value })}
        >
          <option value="newest">{t('sortNewest')}</option>
          <option value="name">{t('sortName')}</option>
        </FilterSelect>
      </ListToolbar>

      <Notice>{notice}</Notice>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={IdCard}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
          onClear={() =>
            setParams({ search: undefined, active: undefined, designation: undefined })
          }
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
                        {tc('code')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tc('name')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('designation')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tc('phone')}
                      </th>
                      {showSalary ? (
                        <th scope="col" className={table.th}>
                          {t('monthlySalary')}
                        </th>
                      ) : null}
                      <th scope="col" className={table.th}>
                        {t('joiningDate')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tc('status')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {tc('actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((e) => (
                      <tr key={e.id} className={table.row}>
                        <td className={cn(table.td, 'whitespace-nowrap tabular-nums')}>{e.code}</td>
                        <th scope="row" className={cn(table.td, 'font-medium')}>
                          <Link
                            href={`${base}/${e.id}`}
                            prefetch={false}
                            className="hover:underline"
                          >
                            {e.name}
                          </Link>
                        </th>
                        <td className={table.td}>{nameOf(e.designation)}</td>
                        <td className={cn(table.td, 'whitespace-nowrap tabular-nums')}>
                          {e.phone ?? '—'}
                        </td>
                        {showSalary ? (
                          <td className={table.td}>
                            {hasSalary(e) ? (
                              <Money value={e.monthlySalary} className="font-semibold" />
                            ) : null}
                          </td>
                        ) : null}
                        <td className={cn(table.td, 'whitespace-nowrap')}>{day(e.joiningDate)}</td>
                        <td className={table.td}>
                          <StatusBadge active={e.isActive} />
                        </td>
                        <td className={cn(table.td, 'py-2')}>
                          <div className="flex items-center justify-end gap-1">{actions(e)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((e) => (
                  <MobileCard
                    key={e.id}
                    href={`${base}/${e.id}`}
                    title={e.name}
                    meta={[e.code, nameOf(e.designation), e.phone].filter(Boolean).join(' · ')}
                    badge={<ActiveBadge active={e.isActive} />}
                    facts={[
                      showSalary &&
                        hasSalary(e) && {
                          label: t('monthlySalary'),
                          value: <Money value={e.monthlySalary} />,
                          emphasis: true,
                          wide: true,
                        },
                      {
                        label: t('joiningDate'),
                        value: day(e.joiningDate),
                      },
                    ]}
                    actions={actions(e, 'link')}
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

const linkButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-medium hover:bg-surface-muted';
