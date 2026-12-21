'use client';

import { Building2, Plus, UserRound, Users } from 'lucide-react';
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
  const stat = (label: string, value: React.ReactNode, emphasis = false) => (
    <div className="rounded-card border border-border bg-surface p-4">
      <p className="text-xs font-medium text-fg-muted">{label}</p>
      <p className={cn('mt-1 text-lg', emphasis ? 'font-semibold' : 'font-medium')}>{value}</p>
    </div>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {stat(
        t('investors'),
        t('counts', { people: summary.investorCount, businesses: summary.businessCount }),
      )}
      {stat(t('invested'), <Money value={summary.totalInvested} />)}
      {stat(t('withdrawn'), <Money value={summary.totalWithdrawn} />)}
      {stat(t('net'), <Money value={summary.net} />, true)}
    </div>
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
    <div className="space-y-4">
      <CapitalTabs slug={slug} />
      {query.data ? <SummaryCards summary={query.data.summary} /> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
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
                  active:
                    e.target.value === 'true' ? undefined : (e.target.value as InvestorActive),
                })
              }
              className={inputClass}
            >
              <option value="true">{ti('filters.activeOnly')}</option>
              <option value="false">{ti('filters.inactiveOnly')}</option>
              <option value="all">{ti('filters.all')}</option>
            </select>
          </div>
        </div>
        {canManage ? (
          <Link href={`${base}/new`} prefetch={false} className={buttonLink}>
            <Plus aria-hidden className="size-4" />
            {ti('new')}
          </Link>
        ) : null}
      </div>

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
              <div className="overflow-x-auto rounded-card border border-border bg-surface">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-fg-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {ti('columns.name')}
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {ti('columns.type')}
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        {ti('columns.timesInvested')}
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        {ti('columns.invested')}
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        {ti('columns.timesWithdrawn')}
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        {ti('columns.withdrawn')}
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        {ti('columns.net')}
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        {ti('columns.last')}
                      </th>
                      <th scope="col" className="px-4 py-3">
                        <span className="sr-only">{tc('details')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => {
                      const href = investorHref(slug, row);
                      const name = investorName(row);
                      return (
                        <tr
                          key={href}
                          className="border-b border-border last:border-0 hover:bg-surface-muted"
                        >
                          <th scope="row" className="px-4 py-3 font-medium">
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
                          <td className="px-4 py-3">
                            <TypeText investor={row} />
                          </td>
                          <td className="px-4 py-3 text-right">{row.timesInvested}</td>
                          <td className="px-4 py-3 text-right">
                            <Money value={row.totalInvested} />
                          </td>
                          <td className="px-4 py-3 text-right">{row.timesWithdrawn}</td>
                          <td className="px-4 py-3 text-right">
                            <Money value={row.totalWithdrawn} />
                          </td>
                          <td className="px-4 py-3 text-right font-medium">
                            <Money value={row.net} />
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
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
                    <li key={href} className="rounded-card border border-border bg-surface p-4">
                      <Link href={href} prefetch={false} className="block hover:underline">
                        <span className="flex items-start justify-between gap-3">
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
                      <div className="mt-3 flex justify-end">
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
    </div>
  );
}
