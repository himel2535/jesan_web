'use client';

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Building2,
  Plus,
  Scale,
  UserRound,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { ListSkeleton } from '@/core/ui/skeleton';
import { inputClass } from '@/core/ui/text-field';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money, useNameOf } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { ListEmpty, LoadError } from '../master-data/shared/states';
import { useInvestors } from './api';
import { CapitalTabs, buttonLink, useBusinessDay, useSetFilters } from './shared';
import { SuppliersWithCredit } from './suppliers-with-credit';
import { FilterBar, KpiGrid, KpiStat, flowClass, table } from './ui';
import type { Investor, InvestorActive, InvestorFilters, InvestorSummary } from './types';

function useInvestorFilters(): InvestorFilters {
  const p = useSearchParams();
  const active = p.get('active');
  return {
    search: p.get('search')?.trim() || undefined,
    active: active === 'false' || active === 'all' ? active : 'true',
    page: parsePageParam(p.get('page')),
  };
}

/** Where an investor row leads: a recorded person, or another business seen through transfers. */
export function investorHref(slug: string, investor: Investor): string {
  const base = `/b/${encodeURIComponent(slug)}/capital/investors`;
  return investor.type === 'business' && investor.business
    ? `${base}/from-business/${encodeURIComponent(investor.business.slug)}`
    : `${base}/${investor.id ?? ''}`;
}

/** Name to show: a business is named in the reader's language, a person as recorded. */
export function useInvestorName() {
  const name = useNameOf();
  return (investor: Investor) =>
    investor.type === 'business' && investor.business ? name(investor.business) : investor.name;
}

function SummaryCards({ summary }: { summary: InvestorSummary }) {
  const t = useTranslations('dealership.capital.investors.summary');
  return (
    <KpiGrid>
      <KpiStat
        hue="purple"
        icon={Users}
        label={t('investors')}
        value={
          <span className="text-base">
            {t('counts', { people: summary.investorCount, businesses: summary.businessCount })}
          </span>
        }
      />
      <KpiStat
        hue="green"
        icon={ArrowDownToLine}
        label={t('invested')}
        value={<Money value={summary.totalInvested} />}
      />
      <KpiStat
        hue="orange"
        icon={ArrowUpFromLine}
        label={t('withdrawn')}
        value={<Money value={summary.totalWithdrawn} />}
      />
      <KpiStat hue="blue" icon={Scale} label={t('net')} value={<Money value={summary.net} />} />
    </KpiGrid>
  );
}

function TypeText({ investor }: { investor: Investor }) {
  const t = useTranslations('dealership.capital.investors.types');
  const Icon = investor.type === 'business' ? Building2 : UserRound;
  return (
    <span className="inline-flex items-center gap-1.5 text-fg-muted">
      <Icon aria-hidden className="size-4" />
      {t(investor.type)}
    </span>
  );
}

/**
 * Everyone who put money into this business: the people the owner recorded and, after them,
 * other businesses that sent capital or a loan (read from the transfers). 10 per page; the
 * counts and totals are jesan-api's, and `net` is what the investor still has in the business.
 */
export function InvestorsList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital');
  const ti = useTranslations('dealership.capital.investors');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const day = useBusinessDay();
  const isDesktop = useIsDesktop();
  const investorName = useInvestorName();
  const setFilters = useSetFilters();
  const canManage = useCan('capital.manage');
  const filters = useInvestorFilters();
  const query = useInvestors(slug, businessId, filters);
  const base = `/b/${encodeURIComponent(slug)}/capital/investors`;

  const items = query.data?.items ?? [];
  const filtered = Boolean(filters.search) || filters.active !== 'true';

  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  return (
    <div className="space-y-2">
      <CapitalTabs slug={slug} />
      {query.data ? <SummaryCards summary={query.data.summary} /> : null}
      <FilterBar
        action={
          canManage ? (
            <Link href={`${base}/new`} prefetch={false} className={buttonLink}>
              <Plus aria-hidden className="size-4" />
              {ti('new')}
            </Link>
          ) : null
        }
      >
        <div>
          {label(`${id}-search`, ti('filters.search'))}
          <input
            id={`${id}-search`}
            type="search"
            defaultValue={filters.search ?? ''}
            placeholder={ti('filters.searchPlaceholder')}
            onChange={(e) => setFilters({ search: e.target.value.trim() || undefined })}
            className={inputClass}
          />
        </div>
        <div>
          {label(`${id}-active`, ti('filters.active'))}
          <select
            id={`${id}-active`}
            value={filters.active}
            onChange={(e) =>
              setFilters({
                active: e.target.value === 'true' ? undefined : (e.target.value as InvestorActive),
              })
            }
            className={inputClass}
          >
            <option value="true">{ti('filters.activeOnly')}</option>
            <option value="false">{ti('filters.inactiveOnly')}</option>
            <option value="all">{ti('filters.all')}</option>
          </select>
        </div>
      </FilterBar>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <ListEmpty
          filtered={filtered}
          icon={Users}
          title={ti('emptyTitle')}
          description={ti('emptyDescription')}
          onClear={() => setFilters({ search: undefined, active: undefined })}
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
                        {ti('columns.name')}
                      </th>
                      <th scope="col" className={table.th}>
                        {ti('columns.type')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {ti('columns.timesInvested')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {ti('columns.invested')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {ti('columns.timesWithdrawn')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {ti('columns.withdrawn')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {ti('columns.net')}
                      </th>
                      <th scope="col" className={table.th}>
                        {ti('columns.last')}
                      </th>
                      <th scope="col" className={table.th}>
                        <span className="sr-only">{tc('details')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => {
                      const href = investorHref(slug, row);
                      const name = investorName(row);
                      return (
                        <tr key={href} className={table.row}>
                          <th scope="row" className={table.th}>
                            <Link href={href} prefetch={false} className="hover:underline">
                              {name}
                            </Link>
                            {row.code ? (
                              <span className="block font-mono text-xs font-normal text-fg-muted">
                                {row.code}
                              </span>
                            ) : null}
                            {!row.isActive ? (
                              <span className="block text-xs font-normal text-danger">
                                {ti('inactive')}
                              </span>
                            ) : null}
                          </th>
                          <td className="px-3 py-3">
                            <TypeText investor={row} />
                          </td>
                          <td className="px-3 py-3 text-right">{row.timesInvested}</td>
                          <td className="px-3 py-3 text-right">
                            <Money value={row.totalInvested} className={flowClass.in} />
                          </td>
                          <td className="px-3 py-3 text-right">{row.timesWithdrawn}</td>
                          <td className="px-3 py-3 text-right">
                            <Money value={row.totalWithdrawn} className={flowClass.out} />
                          </td>
                          <td className={cn(table.th, 'text-right')}>
                            <Money value={row.net} />
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {row.lastEntryDate ? day(row.lastEntryDate) : '—'}
                          </td>
                          <td className="px-4 py-2 text-right">
                            <DetailsLink href={href} name={name} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((row) => {
                  const href = investorHref(slug, row);
                  const name = investorName(row);
                  return (
                    <li key={href} className="rounded-card border border-border bg-surface p-2">
                      <Link href={href} prefetch={false} className="block hover:underline">
                        <span className="flex items-start justify-between gap-1.5">
                          <span className="font-medium">{name}</span>
                          <TypeText investor={row} />
                        </span>
                        {row.code ? (
                          <span className="block font-mono text-xs text-fg-muted">{row.code}</span>
                        ) : null}
                      </Link>
                      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                        <dt className="text-fg-muted">{ti('columns.invested')}</dt>
                        <dd className="text-right">
                          <Money value={row.totalInvested} /> · {row.timesInvested}
                        </dd>
                        <dt className="text-fg-muted">{ti('columns.withdrawn')}</dt>
                        <dd className="text-right">
                          <Money value={row.totalWithdrawn} /> · {row.timesWithdrawn}
                        </dd>
                        <dt className="font-medium">{ti('columns.net')}</dt>
                        <dd className="text-right font-medium">
                          <Money value={row.net} />
                        </dd>
                      </dl>
                      <div className="mt-1.5 flex justify-end">
                        <DetailsLink href={href} name={name} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <p className="text-xs text-fg-muted">{t('investors.listNote')}</p>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
      <SuppliersWithCredit slug={slug} businessId={businessId} />
    </div>
  );
}
