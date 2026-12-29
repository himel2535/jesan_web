'use client';

import { Coins, Pencil, Percent, PiggyBank, Plus } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import type { Locale } from '@/core/i18n/config';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money } from '../master-data/shared/display';
import { ListSkeleton, LoadError, Notice } from '../master-data/shared/states';
import { useDashboardCommissionSeries } from '../dashboard/api';
import {
  calendarYearOfMonth,
  fiscalMonths,
  fiscalYearOf,
  fiscalYearOptions,
  fiscalYearShortLabel,
  monthLabel,
} from '../fiscal-period';
import { useCommissionEntries, useCommissionSummary } from './api';
import { EntryForm } from './entry-form';
import { CommissionKpiCard } from './kpi-card';
import type { CommissionEntry } from './types';
import { VoucherLink } from '../vouchers/voucher-link';
import { useMethodLabel } from '../sales/shared';

const TODAY = businessToday();
const THIS_FISCAL_YEAR = fiscalYearOf(TODAY);
const THIS_MONTH = Number(TODAY.slice(5, 7));
const FISCAL_YEARS = fiscalYearOptions(TODAY);
const MONTHS = fiscalMonths();

const monthKey = (fiscalYear: number, month: number) =>
  `${String(calendarYearOfMonth(fiscalYear, month))}-${String(month).padStart(2, '0')}`;

/** A month that has not started yet (later than this month in the business's time zone). */
const isFuture = (fiscalYear: number, month: number) =>
  monthKey(fiscalYear, month) > TODAY.slice(0, 7);

/**
 * `?fiscalYear=` (July to June) and `?month=` (1-12, within that fiscal year); the defaults are
 * this fiscal year and this month, or June for a past fiscal year. An old `?year=` is ignored.
 */
function usePeriodParams() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const rawYear = Number(params.get('fiscalYear'));
  const fiscalYear = FISCAL_YEARS.includes(rawYear) ? rawYear : THIS_FISCAL_YEAR;
  const defaultMonth = (fy: number) => (fy === THIS_FISCAL_YEAR ? THIS_MONTH : 6);
  const rawMonth = Number(params.get('month'));
  const month =
    Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12 && !isFuture(fiscalYear, rawMonth)
      ? rawMonth
      : defaultMonth(fiscalYear);

  const update = (nextYear: number, nextMonth: number) => {
    const search = new URLSearchParams(params.toString());
    search.delete('year');
    if (nextYear === THIS_FISCAL_YEAR) search.delete('fiscalYear');
    else search.set('fiscalYear', String(nextYear));
    const safeMonth = isFuture(nextYear, nextMonth) ? defaultMonth(nextYear) : nextMonth;
    if (safeMonth === defaultMonth(nextYear)) search.delete('month');
    else search.set('month', String(safeMonth));
    search.delete('page');
    const qs = search.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return {
    fiscalYear,
    month,
    setFiscalYear: (next: number) => update(next, month),
    setMonth: (next: number) => update(fiscalYear, next),
  };
}

/** Fiscal-year and month KPI cards, each with its own dropdown (`commission.view`, owner-only). */
function CommissionKpis({
  slug,
  businessId,
  fiscalYear,
  month,
  setFiscalYear,
  setMonth,
}: {
  slug: string;
  businessId: string;
  fiscalYear: number;
  month: number;
  setFiscalYear: (fiscalYear: number) => void;
  setMonth: (month: number) => void;
}) {
  const t = useTranslations('dealership.commission.summary');
  const format = useFormat();
  const locale = useLocale() as Locale;
  // Both totals come from the server (no money is added up here).
  const summary = useCommissionSummary(slug, businessId, fiscalYear);
  const series = useDashboardCommissionSeries(slug, businessId, fiscalYear);
  const monthly = series.data?.months.find((row) => row.month === monthKey(fiscalYear, month));
  const monthName = (m: number) =>
    format.date(`${monthKey(fiscalYear, m)}-01T00:00:00+06:00`, { month: 'long' });

  return (
    <div className="dash-scope grid gap-1.5 sm:grid-cols-2">
      <CommissionKpiCard
        hue="green"
        icon={<PiggyBank aria-hidden className="size-4" />}
        title={t('fiscalYearTitle')}
        selectId="commission-year"
        selectLabel={t('selectFiscalYear')}
        selectValue={String(fiscalYear)}
        options={FISCAL_YEARS.map((fy) => ({
          value: String(fy),
          label: fiscalYearShortLabel(fy, locale),
        }))}
        onSelect={(value) => setFiscalYear(Number(value))}
        loading={summary.isPending}
        busy={summary.isFetching}
        error={
          summary.isError ? (
            <LoadError error={summary.error} onRetry={() => void summary.refetch()} />
          ) : null
        }
        value={summary.data ? <Money value={summary.data.totalReceived} /> : null}
        note={summary.data ? t('entries', { count: summary.data.entryCount }) : null}
      />
      <CommissionKpiCard
        hue="blue"
        icon={<Coins aria-hidden className="size-4" />}
        title={t('monthlyTitle')}
        selectId="commission-month"
        selectLabel={t('selectMonth')}
        selectValue={String(month)}
        options={MONTHS.map((m) => ({
          value: String(m),
          label: monthName(m),
          disabled: isFuture(fiscalYear, m),
        }))}
        onSelect={(value) => setMonth(Number(value))}
        loading={series.isPending}
        busy={series.isFetching}
        error={
          series.isError ? (
            <LoadError error={series.error} onRetry={() => void series.refetch()} />
          ) : null
        }
        value={<Money value={monthly?.received ?? '0.00'} />}
        note={monthLabel(fiscalYear, month, locale)}
      />
    </div>
  );
}

/** Fiscal-year and month totals + paginated list of commission received (`commission.view`, owner-only). */
export function CommissionView({ slug, businessId }: { slug: string; businessId: string }) {
  const canManage = useCan('commission.manage');
  const period = usePeriodParams();
  const [dialog, setDialog] = useState<{ entry: CommissionEntry | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [created, setCreated] = useState<CommissionEntry | null>(null);

  return (
    <div className="space-y-3">
      <Notice>{notice}</Notice>
      {created ? (
        <VoucherLink slug={slug} path={`commission/${created.id}`} code={created.code} />
      ) : null}

      <CommissionKpis slug={slug} businessId={businessId} {...period} />

      <EntriesList
        slug={slug}
        businessId={businessId}
        canManage={canManage}
        onNew={() => setDialog({ entry: null })}
        onEdit={(entry) => setDialog({ entry })}
      />

      {dialog ? (
        <EntryForm
          entry={dialog.entry}
          slug={slug}
          businessId={businessId}
          onClose={() => setDialog(null)}
          onSaved={(message, saved) => {
            setDialog(null);
            setNotice(message);
            setCreated(saved ?? null);
          }}
        />
      ) : null}
    </div>
  );
}

function EntriesList({
  slug,
  businessId,
  canManage,
  onNew,
  onEdit,
}: {
  slug: string;
  businessId: string;
  canManage: boolean;
  onNew: () => void;
  onEdit: (entry: CommissionEntry) => void;
}) {
  const t = useTranslations('dealership.commission.entry');
  const tc = useTranslations('dealership.common');
  const format = useFormat();
  const isDesktop = useIsDesktop();
  const params = useSearchParams();
  const page = parsePageParam(params.get('page'));
  const query = useCommissionEntries(slug, businessId, page);
  const when = (iso: string) => format.date(`${iso}T00:00:00+06:00`);
  const editButton = (entry: CommissionEntry) =>
    canManage ? (
      <Button
        variant="secondary"
        onClick={() => onEdit(entry)}
        aria-label={t('editFor', { date: when(entry.receivedDate) })}
      >
        <Pencil aria-hidden className="size-3" />
        {tc('edit')}
      </Button>
    ) : null;

  return (
    <section className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {canManage ? (
          <Button onClick={onNew}>
            <Plus aria-hidden className="size-4" />
            {t('new')}
          </Button>
        ) : null}
      </div>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState icon={Percent} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.head}>
                    <tr>
                      <th scope="col" className={table.th}>
                        {t('receivedDate')}
                      </th>
                      <th scope="col" className={cn(table.th, 'text-right')}>
                        {t('amount')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('note')}
                      </th>
                      <th scope="col" className={table.th}>
                        <span className="sr-only">{t('actions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {query.data.items.map((entry) => (
                      <tr key={entry.id} className={table.row}>
                        <th scope="row" className={cn(table.td, 'font-medium whitespace-nowrap')}>
                          {when(entry.receivedDate)}
                        </th>
                        <td className={cn(table.td, 'text-right tabular-nums')}>
                          <Money value={entry.amount} />
                        </td>
                        <td className={cn(table.td, 'max-w-md break-words')}>
                          {entry.note ?? '—'}
                          <Paid entry={entry} />
                        </td>
                        <td className={table.td}>
                          <div className="flex justify-end gap-2">
                            <VoucherLink
                              slug={slug}
                              path={`commission/${entry.id}`}
                              code={entry.code}
                              compact
                            />
                            {editButton(entry)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {query.data.items.map((entry) => (
                  <MobileCard
                    key={entry.id}
                    title={when(entry.receivedDate)}
                    meta={
                      <>
                        {entry.code}
                        {entry.method ? (
                          <>
                            {' · '}
                            <PaidMethod entry={entry} />
                          </>
                        ) : null}
                      </>
                    }
                    facts={[
                      {
                        label: t('amount'),
                        value: <Money value={entry.amount} />,
                        emphasis: true,
                        wide: true,
                      },
                    ]}
                    actions={
                      <>
                        <VoucherLink
                          slug={slug}
                          path={`commission/${entry.id}`}
                          code={entry.code}
                          compact
                        />
                        {editButton(entry)}
                      </>
                    }
                  >
                    {entry.note ? (
                      <p className="mt-2 text-sm break-words text-fg-muted">{entry.note}</p>
                    ) : null}
                  </MobileCard>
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

/** How the commission came in, when it was recorded. */
function PaidMethod({ entry }: { entry: CommissionEntry }) {
  const methodLabel = useMethodLabel();
  return entry.method ? methodLabel(entry.method, entry.account) : null;
}

function Paid({ entry }: { entry: CommissionEntry }) {
  const methodLabel = useMethodLabel();
  return entry.method ? (
    <span className="block text-xs text-fg-muted">{methodLabel(entry.method, entry.account)}</span>
  ) : null;
}
