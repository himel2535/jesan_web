'use client';

import { Wallet } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { cn } from '@/core/ui/cn';
import { FilterBar, FilterDate, FilterSelect } from '@/core/ui/filter-bar';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import {
  StatusPillText,
  StatusText,
  dateParam,
  useBusinessDay,
  useMethodLabel,
  useSetFilters,
} from '../expenses/shared';
import { ListSkeleton } from '../expenses/skeletons';
import { Money, useNameOf } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { ListEmpty, LoadError } from '../master-data/shared/states';
import { ListPrintLink } from '../statements/print-link';
import { useEmployees, useSalaryMethods, useSalaryPayments } from './api';
import { MonthField, useMonthLabel, useThisMonth } from './month';
import { SalaryChartPanel } from './salary-chart-panel';
import { SalarySummaryCards } from './salary-summary-cards';
import type { SalaryPaymentFilters } from './types';

const linkButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-medium hover:bg-surface-muted';

function useSalaryFilters(): SalaryPaymentFilters {
  const p = useSearchParams();
  const status = p.get('status');
  return {
    employeeId: p.get('employeeId') || undefined,
    periodMonth: p.get('periodMonth') || undefined,
    method: p.get('method') || undefined,
    status: status === 'active' || status === 'void' ? status : undefined,
    from: dateParam(p, 'from'),
    to: dateParam(p, 'to'),
    page: parsePageParam(p.get('page')),
  };
}

/**
 * Every salary paid, 10 a page, newest first (`salary.payment.view`). Each row is also an
 * expense, so the cash book and the reports already count it; nothing here is worked out in the
 * browser.
 */
export function SalaryList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.payroll.salary');
  const tc = useTranslations('dealership.common');
  const tp = useTranslations('dealership.payroll');
  const id = useId();
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const thisMonth = useThisMonth();
  const monthLabel = useMonthLabel();
  const canCreate = useCan('salary.payment.create');
  const canSeeEmployees = useCan('employee.view');
  const filters = useSalaryFilters();
  const query = useSalaryPayments(slug, businessId, filters);
  const methods = useSalaryMethods(slug, businessId, canCreate || Boolean(filters.method));
  // The picker needs names only; one page of people is enough to filter by the common ones.
  const employees = useEmployees(
    slug,
    businessId,
    { active: 'all', sort: 'name', page: 1 },
    canSeeEmployees,
  );
  const base = `/b/${encodeURIComponent(slug)}/salary-payments`;

  const items = query.data?.items ?? [];
  const filtered = Boolean(
    filters.status ||
    filters.employeeId ||
    filters.periodMonth ||
    filters.method ||
    filters.from ||
    filters.to,
  );

  const clearFilters = () =>
    setFilters({
      status: undefined,
      employeeId: undefined,
      periodMonth: undefined,
      method: undefined,
      from: undefined,
      to: undefined,
    });

  return (
    <div className="space-y-2">
      <SalarySummaryCards
        slug={slug}
        businessId={businessId}
        periodMonth={filters.periodMonth ?? thisMonth}
      />
      {/*
        What goes out on salary each month, the owner's own question. It sits here and not on the
        dashboard: that page is fixed to one screen and e2e guards it (DECISIONS.md).
      */}
      <div className="dash-scope h-[240px] empty:hidden">
        <SalaryChartPanel slug={slug} businessId={businessId} today={businessToday()} />
      </div>
      <FilterBar
        action={
          <>
            <ListPrintLink />
            {canCreate ? (
              <Link href={`${base}/run`} prefetch={false} className={linkButton}>
                <Wallet aria-hidden className="size-4" />
                {t('run')}
              </Link>
            ) : null}
          </>
        }
        create={canCreate ? { label: t('new'), href: `${base}/new` } : null}
        onClearAll={clearFilters}
      >
        <MonthField
          id={`${id}-month`}
          label={t('periodMonth')}
          value={filters.periodMonth ?? ''}
          allowEmpty
          emptyLabel={t('periodMonthAll')}
          onChange={(periodMonth) => setFilters({ periodMonth: periodMonth || undefined })}
        />
        <FilterDate
          id={`${id}-from`}
          label={tp('salary.paymentDate')}
          value={filters.from}
          max={filters.to}
          onChange={(from) => setFilters({ from })}
        />
        <FilterDate
          id={`${id}-to`}
          label={t('filters.to')}
          value={filters.to}
          min={filters.from}
          onChange={(to) => setFilters({ to })}
        />
        {employees.data && employees.data.items.length > 0 ? (
          <FilterSelect
            id={`${id}-employee`}
            label={t('employee')}
            value={filters.employeeId ?? ''}
            onChange={(value) => setFilters({ employeeId: value || undefined })}
          >
            <option value="">{t('employeeAll')}</option>
            {employees.data.items.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </FilterSelect>
        ) : null}
        {methods.data && methods.data.length > 0 ? (
          <FilterSelect
            id={`${id}-method`}
            label={t('method')}
            value={filters.method ?? ''}
            onChange={(value) => setFilters({ method: value || undefined })}
          >
            <option value="">{t('methodAll')}</option>
            {methods.data.map((m) => (
              <option key={m} value={m}>
                {methodLabel(m)}
              </option>
            ))}
          </FilterSelect>
        ) : null}
        <FilterSelect
          id={`${id}-status`}
          label={t('status.label')}
          value={filters.status ?? ''}
          onChange={(value) => setFilters({ status: value || undefined })}
        >
          <option value="">{t('status.all')}</option>
          <option value="active">{t('status.active')}</option>
          <option value="void">{t('status.void')}</option>
        </FilterSelect>
      </FilterBar>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={Wallet}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
          onClear={clearFilters}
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
                        {t('paymentDate')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('employee')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('periodMonth')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('method')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('amount')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('status.label')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {tc('actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((p) => (
                      <tr key={p.id} className={table.row}>
                        <td className={cn(table.td, 'font-mono text-xs')}>{p.code}</td>
                        <td className={cn(table.td, 'whitespace-nowrap')}>{day(p.paymentDate)}</td>
                        <th scope="row" className={cn(table.td, 'font-medium')}>
                          {p.employee.name}
                          <span className="block text-xs font-normal text-fg-muted">
                            {nameOf(p.employee.designation)}
                          </span>
                        </th>
                        <td className={cn(table.td, 'whitespace-nowrap')}>
                          {monthLabel(p.periodMonth)}
                        </td>
                        <td className={table.td}>{methodLabel(p.method, p.account)}</td>
                        <td className={table.td}>
                          <Money value={p.amount} className="font-semibold" />
                        </td>
                        <td className={table.td}>
                          <StatusText status={p.status} />
                        </td>
                        <td className={cn(table.td, 'py-2')}>
                          <div className="flex items-center justify-end gap-1">
                            <DetailsLink href={`${base}/${p.id}`} name={p.code} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((p) => (
                  <MobileCard
                    key={p.id}
                    href={`${base}/${p.id}`}
                    title={p.employee.name}
                    meta={`${p.code} · ${day(p.paymentDate)}`}
                    badge={<StatusPillText status={p.status} />}
                    facts={[
                      {
                        label: t('amount'),
                        value: <Money value={p.amount} />,
                        emphasis: true,
                      },
                      { label: t('periodMonth'), value: monthLabel(p.periodMonth) },
                      { label: t('method'), value: methodLabel(p.method, p.account), wide: true },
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
