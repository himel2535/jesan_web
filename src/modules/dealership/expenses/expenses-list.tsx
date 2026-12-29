'use client';

import { Receipt, Tags } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { FilterBar, FilterDate, FilterSelect } from '@/core/ui/filter-bar';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money, useNameOf } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { ListEmpty, LoadError } from '../master-data/shared/states';
import { ListPrintLink } from '../statements/print-link';
import { useExpenseCategories, useExpenseMethods, useExpenses } from './api';
import { ListSkeleton } from './skeletons';
import {
  StatusPillText,
  StatusText,
  dateParam,
  useBusinessDay,
  useExpenseSummaryRanges,
  useMethodLabel,
  useSetFilters,
} from './shared';
import { ExpensesSummaryCards } from './summary-cards';
import type { ExpenseFilters } from './types';

const linkButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-4 text-sm font-medium hover:bg-surface-muted';

function useExpenseFilters(): ExpenseFilters {
  const p = useSearchParams();
  const status = p.get('status');
  return {
    categoryId: p.get('categoryId') || undefined,
    method: p.get('method') || undefined,
    status: status === 'active' || status === 'void' ? status : undefined,
    from: dateParam(p, 'from'),
    to: dateParam(p, 'to'),
    page: parsePageParam(p.get('page')),
  };
}

/** Expenses, 10 per page, newest first (`expense.view`). */
export function ExpensesList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.expenses');
  const tc = useTranslations('dealership.common');
  const tx = useTranslations('dealership.expenses.common');
  const id = useId();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const canCreate = useCan('expense.create');
  const canManageCategories = useCan('expense.category.manage');
  const filters = useExpenseFilters();
  const summaryRanges = useExpenseSummaryRanges();
  const query = useExpenses(slug, businessId, filters);
  const categories = useExpenseCategories(slug, businessId, 'all');
  const methods = useExpenseMethods(slug, businessId, canCreate || Boolean(filters.method));
  const base = `/b/${encodeURIComponent(slug)}/expenses`;

  const items = query.data?.items ?? [];
  const filtered = Boolean(
    filters.status || filters.categoryId || filters.method || filters.from || filters.to,
  );

  const clearFilters = () =>
    setFilters({
      status: undefined,
      categoryId: undefined,
      method: undefined,
      from: undefined,
      to: undefined,
    });

  return (
    <div className="space-y-2">
      <ExpensesSummaryCards slug={slug} businessId={businessId} ranges={summaryRanges} />
      <FilterBar
        action={
          <>
            <ListPrintLink />
            {canManageCategories ? (
              <Link href={`${base}/categories`} prefetch={false} className={linkButton}>
                <Tags aria-hidden className="size-4" />
                {t('manageCategories')}
              </Link>
            ) : null}
          </>
        }
        create={canCreate ? { label: t('new'), href: `${base}/new` } : null}
        onClearAll={clearFilters}
      >
        <FilterDate
          id={`${id}-from`}
          label={t('filters.from')}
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
        {categories.data && categories.data.length > 0 ? (
          <FilterSelect
            id={`${id}-category`}
            label={t('category')}
            value={filters.categoryId ?? ''}
            onChange={(value) => setFilters({ categoryId: value || undefined })}
          >
            <option value="">{t('categoryAll')}</option>
            {categories.data.map((c) => (
              <option key={c.id} value={c.id}>
                {nameOf(c)}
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
          icon={Receipt}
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
                        {tx('date')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('category')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('method')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tx('amount')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('status.label')}
                      </th>
                      <th scope="col" className={table.th}>
                        <span className="sr-only">{tc('details')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((e) => {
                      const href = `${base}/${e.id}`;
                      const prefetch = () => router.prefetch(href);
                      return (
                        <tr
                          key={e.id}
                          className={table.row}
                          onMouseEnter={prefetch}
                          onFocus={prefetch}
                        >
                          <th
                            scope="row"
                            className={cn(table.td, 'font-mono font-medium whitespace-nowrap')}
                          >
                            <Link href={href} prefetch={false} className="hover:underline">
                              {e.code}
                            </Link>
                          </th>
                          <td className={cn(table.td, 'whitespace-nowrap')}>
                            {day(e.expenseDate)}
                          </td>
                          <td className={table.td}>{nameOf(e.category)}</td>
                          <td className={table.td}>{methodLabel(e.method, e.account)}</td>
                          <td className={table.td}>
                            <Money value={e.amount} />
                          </td>
                          <td className={table.td}>
                            <StatusText status={e.status} />
                          </td>
                          <td className={cn(table.td, 'py-2 text-right')}>
                            <DetailsLink href={href} name={e.code} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {items.map((e) => (
                  <MobileCard
                    key={e.id}
                    href={`${base}/${e.id}`}
                    title={nameOf(e.category)}
                    meta={`${e.code} · ${day(e.expenseDate)}`}
                    badge={<StatusPillText status={e.status} />}
                    facts={[
                      { label: tx('amount'), value: <Money value={e.amount} />, emphasis: true },
                      { label: t('method'), value: methodLabel(e.method, e.account) },
                    ]}
                    actions={<DetailsLink href={`${base}/${e.id}`} name={e.code} variant="link" />}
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
