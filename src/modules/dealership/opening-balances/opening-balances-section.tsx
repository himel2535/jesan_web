'use client';

import {
  CalendarRange,
  CircleCheck,
  HandCoins,
  NotebookPen,
  Pencil,
  Plus,
  Scale,
  TriangleAlert,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import type { Locale } from '@/core/i18n/config';
import { useFormat } from '@/core/i18n/use-format';
import { sameMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { inputClass } from '@/core/ui/text-field';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { CapitalTabs } from '../capital/shared';
import { FilterBar, KpiGrid, KpiStat, Panel, flowClass, table } from '../capital/ui';
import { Money } from '../master-data/shared/display';
import { ListSkeleton, LoadError, Notice } from '../master-data/shared/states';
import { useOpeningBalances } from './api';
import { EntryDialog } from './entry-dialog';
import { fiscalYearLabel, fiscalYearOf, fiscalYearOptions, monthLabel } from '../fiscal-period';
import { useFiscalYearReport } from '../reports/api';
import type { OpeningBalance } from './types';

/**
 * The go-live reconciliation: the last typed month's due against the software's own customer
 * balances (docs/API.md §১৪-খ `goLiveCheck`). Reuses `reports/fiscal-year` (no new API call) and
 * the same translations as the Reports page's own banner (`dealership.reports.fiscalYear.goLive`).
 * Shown only to `opening.balance.manage` users who can also see `report.view`.
 */
function GoLiveBanner({
  slug,
  businessId,
  fiscalYear,
}: {
  slug: string;
  businessId: string;
  fiscalYear: number;
}) {
  const t = useTranslations('dealership.reports.fiscalYear');
  const tOwn = useTranslations('dealership.openingBalances');
  const locale = useLocale() as Locale;
  const canSeeReport = useCan('report.view');
  const query = useFiscalYearReport(slug, businessId, fiscalYear, canSeeReport);
  const goLive = canSeeReport ? query.data?.goLiveCheck : undefined;
  if (!goLive) return null;
  const gap = !sameMoney(goLive.difference, '0');

  return (
    <div role="status" className="space-y-1.5">
      <Panel
        icon={gap ? TriangleAlert : CircleCheck}
        hue={gap ? 'orange' : 'green'}
        tinted
        title={gap ? t('goLive.gapTitle') : t('goLive.okTitle')}
        note={t('goLive.body', { month: monthLabel(goLive.fiscalYear, goLive.month, locale) })}
        action={
          <Link
            href={`/b/${slug}/reports/fiscal-year?fiscalYear=${fiscalYear}`}
            prefetch={false}
            className="inline-flex min-h-10 items-center text-sm font-medium underline"
          >
            {tOwn('goLiveLink')}
          </Link>
        }
      />
      <KpiGrid className={goLive.softwareAdvance === undefined ? 'lg:grid-cols-3' : undefined}>
        <KpiStat
          hue="blue"
          icon={NotebookPen}
          label={t('goLive.typedDue')}
          value={<Money value={goLive.typedDue} />}
        />
        <KpiStat
          hue="purple"
          icon={Users}
          label={t('goLive.softwareDue')}
          value={<Money value={goLive.softwareDue} />}
        />
        {goLive.softwareAdvance !== undefined ? (
          <KpiStat
            hue="teal"
            icon={HandCoins}
            label={t('goLive.softwareAdvance')}
            value={<Money value={goLive.softwareAdvance} />}
          />
        ) : null}
        <KpiStat
          hue={gap ? 'orange' : 'green'}
          icon={Scale}
          label={t('goLive.difference')}
          value={<Money value={goLive.difference} />}
        />
      </KpiGrid>
    </div>
  );
}

/** `?fiscalYear=` (default: the current fiscal year) and `?page=`. */
function useFiscalYearParam() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const options = fiscalYearOptions();
  const raw = Number(params.get('fiscalYear'));
  const fiscalYear = options.includes(raw) ? raw : fiscalYearOf();

  const setFiscalYear = (next: number) => {
    const search = new URLSearchParams(params.toString());
    if (next === fiscalYearOf()) search.delete('fiscalYear');
    else search.set('fiscalYear', String(next));
    search.delete('page');
    const qs = search.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { fiscalYear, setFiscalYear, options };
}

/**
 * The months traded before the business joined the platform (docs/API.md §১৪-খ): one row per
 * fiscal month, nothing computed. `opening.balance.view` sees the list; `.manage` adds the
 * create/edit buttons. Cost and commission columns exist only with their own permission AND when
 * the API actually sends the field.
 */
export function OpeningBalancesSection({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.openingBalances');
  const locale = useLocale() as Locale;
  const format = useFormat();
  const isDesktop = useIsDesktop();
  const canManage = useCan('opening.balance.manage');
  const canSeeCost = useCan('product.cost.view');
  const canSeeCommission = useCan('commission.view');
  const canSeeDue = useCan('customer.due.view');
  const { fiscalYear, setFiscalYear, options } = useFiscalYearParam();
  const page = parsePageParam(useSearchParams().get('page'));
  const query = useOpeningBalances(slug, businessId, { fiscalYear, page });
  const [dialog, setDialog] = useState<{ entry: OpeningBalance | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const items = query.data?.items ?? [];
  const showCost = canSeeCost && items.some((row) => 'purchaseAmount' in row);
  const showCommission = canSeeCommission && items.some((row) => 'commissionAmount' in row);
  const showDue = canSeeDue && items.some((row) => 'dueAmount' in row);

  const onSaved = (message: string) => {
    setDialog(null);
    setNotice(message);
  };

  return (
    <div className="space-y-2">
      <CapitalTabs slug={slug} />
      <p className="max-w-prose text-sm text-fg-muted">{t('description')}</p>

      {canManage ? (
        <GoLiveBanner slug={slug} businessId={businessId} fiscalYear={fiscalYear} />
      ) : null}

      <FilterBar
        action={
          canManage ? (
            <Button onClick={() => setDialog({ entry: null })}>
              <Plus aria-hidden className="size-4" />
              {t('newEntry')}
            </Button>
          ) : null
        }
      >
        <div className="max-w-xs">
          <label htmlFor="opening-balance-fy" className="mb-1.5 block text-sm font-medium text-fg">
            {t('selectFiscalYear')}
          </label>
          <select
            id="opening-balance-fy"
            value={fiscalYear}
            onChange={(e) => setFiscalYear(Number(e.target.value))}
            className={inputClass}
          >
            {options.map((fy) => (
              <option key={fy} value={fy}>
                {fiscalYearLabel(fy, locale)}
              </option>
            ))}
          </select>
        </div>
      </FilterBar>

      {!canManage ? <p className="text-sm text-fg-muted">{t('readOnly')}</p> : null}

      <Notice>{notice}</Notice>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={CalendarRange} title={t('empty')} />
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.head}>
                    <tr>
                      <th scope="col" className={table.th}>
                        {t('monthColumn')}
                      </th>
                      {showCost ? (
                        <th scope="col" className={cn(table.th, 'text-right')}>
                          {t('purchaseAmount')}
                        </th>
                      ) : null}
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {t('purchaseQuantity')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {t('salesAmount')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {t('salesQuantity')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {t('collectionAmount')}
                      </th>
                      {showCommission ? (
                        <th scope="col" className={cn(table.th, 'text-right')}>
                          {t('commissionAmount')}
                        </th>
                      ) : null}
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {t('expenseAmount')}
                      </th>
                      {showDue ? (
                        <th scope="col" className={cn(table.th, 'text-right')}>
                          {t('dueAmount')}
                        </th>
                      ) : null}
                      {canManage ? (
                        <th scope="col" className={cn(table.th, 'text-right')}>
                          {t('editEntry')}
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <tr key={row.id} className={table.row}>
                        <td className="px-4 py-3 font-medium whitespace-nowrap">
                          {monthLabel(row.fiscalYear, row.month, locale)}
                        </td>
                        {showCost ? (
                          <td className="px-4 py-3 text-right">
                            {row.purchaseAmount !== undefined ? (
                              <Money value={row.purchaseAmount} />
                            ) : (
                              '—'
                            )}
                          </td>
                        ) : null}
                        <td className="px-4 py-3 text-right tabular-nums">
                          {format.quantity(row.purchaseQuantity)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Money value={row.salesAmount} />
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {format.quantity(row.salesQuantity)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Money value={row.collectionAmount} className={flowClass.in} />
                        </td>
                        {showCommission ? (
                          <td className="px-4 py-3 text-right">
                            {row.commissionAmount !== undefined ? (
                              <Money value={row.commissionAmount} />
                            ) : (
                              '—'
                            )}
                          </td>
                        ) : null}
                        <td className="px-4 py-3 text-right">
                          <Money value={row.expenseAmount} className={flowClass.out} />
                        </td>
                        {showDue ? (
                          <td className="px-4 py-3 text-right">
                            {row.dueAmount !== undefined ? <Money value={row.dueAmount} /> : '—'}
                          </td>
                        ) : null}
                        {canManage ? (
                          <td className="px-4 py-2 text-right">
                            <Button
                              variant="ghost"
                              size="md"
                              aria-label={t('editEntry')}
                              onClick={() => setDialog({ entry: row })}
                            >
                              <Pencil aria-hidden className="size-4" />
                            </Button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((row) => (
                  <li key={row.id} className="rounded-card border border-border bg-surface p-2">
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="font-medium">
                        {monthLabel(row.fiscalYear, row.month, locale)}
                      </span>
                      {canManage ? (
                        <Button
                          variant="ghost"
                          size="md"
                          aria-label={t('editEntry')}
                          onClick={() => setDialog({ entry: row })}
                        >
                          <Pencil aria-hidden className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1 text-sm">
                      {showCost && row.purchaseAmount !== undefined ? (
                        <span>
                          <span className="text-fg-muted">{t('purchaseAmount')}: </span>
                          <Money value={row.purchaseAmount} />
                        </span>
                      ) : null}
                      <span>
                        <span className="text-fg-muted">{t('purchaseQuantity')}: </span>
                        {format.quantity(row.purchaseQuantity)}
                      </span>
                      <span>
                        <span className="text-fg-muted">{t('salesAmount')}: </span>
                        <Money value={row.salesAmount} />
                      </span>
                      <span>
                        <span className="text-fg-muted">{t('salesQuantity')}: </span>
                        {format.quantity(row.salesQuantity)}
                      </span>
                      <span>
                        <span className="text-fg-muted">{t('collectionAmount')}: </span>
                        <Money value={row.collectionAmount} />
                      </span>
                      {showCommission && row.commissionAmount !== undefined ? (
                        <span>
                          <span className="text-fg-muted">{t('commissionAmount')}: </span>
                          <Money value={row.commissionAmount} />
                        </span>
                      ) : null}
                      <span>
                        <span className="text-fg-muted">{t('expenseAmount')}: </span>
                        <Money value={row.expenseAmount} />
                      </span>
                      {showDue && row.dueAmount !== undefined ? (
                        <span>
                          <span className="text-fg-muted">{t('dueAmount')}: </span>
                          <Money value={row.dueAmount} />
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}

      {dialog ? (
        <EntryDialog
          entry={dialog.entry}
          defaultFiscalYear={fiscalYear}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
          slug={slug}
          businessId={businessId}
        />
      ) : null}
    </div>
  );
}
