'use client';

import {
  CalendarRange,
  HandCoins,
  Handshake,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TriangleAlert,
  Wallet,
} from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { Locale } from '@/core/i18n/config';
import { useFormat } from '@/core/i18n/use-format';
import { sameMoney } from '@/core/lib/money';
import { cn } from '@/core/ui/cn';
import { inputClass } from '@/core/ui/text-field';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Money } from '../master-data/shared/display';
import { fiscalYearLabel, fiscalYearOf, fiscalYearOptions, monthLabel } from '../fiscal-period';
import { useFiscalYearReport } from './api';
import { ReportPrintLink } from './print/sheet';
import type { FiscalYearMonth, FiscalYearReportResponse } from './types';
import {
  KpiCard,
  KpiGrid,
  REPORT_TABLE,
  ReportPage,
  ReportResult,
  ReportToolbar,
  usePreviousLabel,
} from './ui/report-ui';

/** `?fiscalYear=` (default: the current fiscal year, July to June), ten years back to choose from. */
export function useFiscalYearParam() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const options = fiscalYearOptions(undefined, 10);
  const raw = Number(params.get('fiscalYear'));
  const fiscalYear = options.includes(raw) ? raw : fiscalYearOf();

  const setFiscalYear = (next: number) => {
    const search = new URLSearchParams(params.toString());
    if (next === fiscalYearOf()) search.delete('fiscalYear');
    else search.set('fiscalYear', String(next));
    const qs = search.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { fiscalYear, setFiscalYear, options };
}

/** The matching badge text for a month's `source` (typed in Opening Balance vs the software's own). */
function SourceBadge({ source }: { source: FiscalYearMonth['source'] }) {
  const t = useTranslations('dealership.reports.fiscalYear.source');
  return (
    <span
      className={cn(
        'inline-flex rounded-md border border-border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        source === 'opening' && 'text-fg',
        source === 'live' && 'text-success',
        (source === 'missing' || source === 'future') && 'text-fg-muted',
      )}
    >
      {t(source)}
    </span>
  );
}

/** `—` for a month with no known figure; a tick when the books add up; the gap when they do not. */
function CheckCell({ value }: { value: string | null | undefined }) {
  const t = useTranslations('dealership.reports.fiscalYear');
  if (value === null || value === undefined) return <span className="text-fg-muted">—</span>;
  if (sameMoney(value, '0'))
    return <span className="font-medium text-success">{t('checkOk')}</span>;
  return (
    <span className="inline-flex items-center gap-1 font-medium text-warning">
      <TriangleAlert aria-hidden className="size-4" />
      <Money value={value} />
    </span>
  );
}

function MoneyOrDash({ value }: { value: string | null | undefined }) {
  return value === null || value === undefined ? (
    <span className="text-fg-muted">—</span>
  ) : (
    <Money value={value} />
  );
}

/**
 * The yearly update, July to June, month by month (`report.view`, docs/API.md §১৪-খ): what was
 * bought, sold, collected and spent, and what customers owed at each month's end, so the owner
 * can set it beside the paper books. Months typed in Opening Balance and months traded in the
 * software sit side by side. Every number comes from the API; nothing is added up here. A column
 * exists only when the API sent the field (cost, bags bought, commission, due are permission-gated).
 */
export function FiscalYearReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports.fiscalYear');
  const locale = useLocale() as Locale;
  const { fiscalYear, setFiscalYear, options } = useFiscalYearParam();
  const query = useFiscalYearReport(slug, businessId, fiscalYear);

  return (
    <ReportPage
      icon={CalendarRange}
      hue="indigo"
      title={t('title')}
      subtitle={t('description')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        <div className="max-w-xs">
          <label
            htmlFor="fiscal-year-select"
            className="mb-1.5 block text-sm font-medium text-[var(--dash-fg)]"
          >
            {t('selectFiscalYear')}
          </label>
          <select
            id="fiscal-year-select"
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
      </ReportToolbar>
      <ReportResult query={query} cards={5}>
        {(data) => <Body data={data} />}
      </ReportResult>
    </ReportPage>
  );
}

/**
 * The year's figures as cards, each against the fiscal year before (API `change`), with the
 * months that have passed as its trend line.
 */
function YearCards({ data }: { data: FiscalYearReportResponse }) {
  const t = useTranslations('dealership.reports.fiscalYear');
  const format = useFormat();
  const previousLabel = usePreviousLabel();
  const previous = previousLabel(data.previousTotals);
  const change = data.change ?? {};
  const totals = data.totals;
  const months = data.months.filter((m) => m.source !== 'future');
  const trend = (key: keyof FiscalYearMonth) =>
    months.map((m) => {
      const value = m[key];
      return typeof value === 'string' ? value : undefined;
    });
  return (
    <>
      <KpiGrid>
        <KpiCard
          hue="blue"
          icon={ShoppingCart}
          label={t('columns.salesAmount')}
          value={<Money value={totals.salesAmount} />}
          note={`${t('columns.salesQuantity')} ${format.quantity(totals.salesQuantity)}`}
          change={change.salesAmount}
          previous={previous}
          trend={trend('salesAmount')}
        />
        {totals.purchaseAmount !== undefined || totals.purchaseQuantity !== undefined ? (
          <KpiCard
            hue="green"
            icon={ShoppingBag}
            label={
              totals.purchaseAmount !== undefined
                ? t('columns.purchaseAmount')
                : t('columns.purchaseQuantity')
            }
            value={
              totals.purchaseAmount !== undefined ? (
                <Money value={totals.purchaseAmount} />
              ) : (
                format.quantity(totals.purchaseQuantity ?? '0')
              )
            }
            note={
              totals.purchaseAmount !== undefined && totals.purchaseQuantity !== undefined
                ? `${t('columns.purchaseQuantity')} ${format.quantity(totals.purchaseQuantity)}`
                : undefined
            }
            change={
              totals.purchaseAmount !== undefined ? change.purchaseAmount : change.purchaseQuantity
            }
            previous={previous}
            trend={trend(
              totals.purchaseAmount !== undefined ? 'purchaseAmount' : 'purchaseQuantity',
            )}
          />
        ) : null}
        <KpiCard
          hue="purple"
          icon={HandCoins}
          label={t('columns.collectionAmount')}
          value={<Money value={totals.collectionAmount} />}
          change={change.collectionAmount}
          previous={previous}
          trend={trend('collectionAmount')}
        />
        <KpiCard
          hue="orange"
          icon={Receipt}
          label={t('columns.expenseAmount')}
          value={<Money value={totals.expenseAmount} />}
          change={change.expenseAmount}
          rising="bad"
          previous={previous}
          trend={trend('expenseAmount')}
        />
        {totals.commissionAmount !== undefined ? (
          <KpiCard
            hue="aqua"
            icon={Handshake}
            label={t('columns.commissionAmount')}
            value={<Money value={totals.commissionAmount} />}
            change={change.commissionAmount}
            previous={previous}
            trend={trend('commissionAmount')}
          />
        ) : null}
      </KpiGrid>
      {totals.dueAtEnd !== undefined && totals.dueAtEnd !== null ? (
        <KpiCard
          hue="green"
          icon={Wallet}
          label={t('columns.dueAtEnd')}
          value={<Money value={totals.dueAtEnd} />}
          trend={trend('dueAtEnd')}
          tone="due"
        />
      ) : null}
    </>
  );
}

function Body({ data }: { data: FiscalYearReportResponse }) {
  const t = useTranslations('dealership.reports.fiscalYear');
  const locale = useLocale() as Locale;
  const format = useFormat();
  const isDesktop = useIsDesktop();
  const first = data.months[0];
  const showPurchase = first !== undefined && 'purchaseAmount' in first;
  const showBags = first !== undefined && 'purchaseQuantity' in first;
  const showCommission = first !== undefined && 'commissionAmount' in first;
  const showDue = first !== undefined && 'dueAtEnd' in first;
  // Advances are their own column: one customer's advance never cancels another's due.
  const showAdvance = first !== undefined && 'advanceAtEnd' in first;
  const goLive = data.goLiveCheck;
  const goLiveGap = goLive && !sameMoney(goLive.difference, '0');

  return (
    <>
      <YearCards data={data} />
      {goLive ? (
        <div
          role="status"
          className={cn(
            'rounded-card border px-2 py-1.5 text-sm',
            goLiveGap ? 'border-warning text-warning' : 'border-success text-success',
          )}
        >
          <p className="font-medium">{goLiveGap ? t('goLive.gapTitle') : t('goLive.okTitle')}</p>
          <p className="mt-1 text-fg">
            {t('goLive.body', { month: monthLabel(goLive.fiscalYear, goLive.month, locale) })}
          </p>
          <dl
            className={cn(
              'mt-2 grid gap-1 text-fg',
              goLive.softwareAdvance !== undefined ? 'sm:grid-cols-4' : 'sm:grid-cols-3',
            )}
          >
            <div>
              <dt className="text-fg-muted">{t('goLive.typedDue')}</dt>
              <dd>
                <Money value={goLive.typedDue} />
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">{t('goLive.softwareDue')}</dt>
              <dd>
                <Money value={goLive.softwareDue} />
              </dd>
            </div>
            {goLive.softwareAdvance !== undefined ? (
              <div>
                <dt className="text-fg-muted">{t('goLive.softwareAdvance')}</dt>
                <dd>
                  <Money value={goLive.softwareAdvance} />
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-fg-muted">{t('goLive.difference')}</dt>
              <dd className="font-medium">
                <Money value={goLive.difference} />
              </dd>
            </div>
          </dl>
        </div>
      ) : null}

      {isDesktop ? (
        <div className={REPORT_TABLE.frame}>
          <table className={REPORT_TABLE.table}>
            <thead className={REPORT_TABLE.head}>
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  {t('columns.month')}
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  {t('columns.source')}
                </th>
                {showPurchase ? <Th>{t('columns.purchaseAmount')}</Th> : null}
                {showBags ? <Th>{t('columns.purchaseQuantity')}</Th> : null}
                <Th>{t('columns.salesAmount')}</Th>
                <Th>{t('columns.salesQuantity')}</Th>
                <Th>{t('columns.collectionAmount')}</Th>
                <Th>{t('columns.expenseAmount')}</Th>
                {showCommission ? <Th>{t('columns.commissionAmount')}</Th> : null}
                {showDue ? <Th>{t('columns.dueAtEnd')}</Th> : null}
                {showAdvance ? <Th>{t('columns.advanceAtEnd')}</Th> : null}
                {showDue ? <Th>{t('columns.dueCheck')}</Th> : null}
              </tr>
            </thead>
            <tbody>
              {data.months.map((m) => (
                <tr key={m.period} className={REPORT_TABLE.row}>
                  <th scope="row" className="px-4 py-3 font-medium whitespace-nowrap">
                    {monthLabel(m.fiscalYear, m.month, locale)}
                  </th>
                  <td className="px-4 py-3">
                    <SourceBadge source={m.source} />
                  </td>
                  {showPurchase ? (
                    <Td>
                      <MoneyOrDash value={m.purchaseAmount} />
                    </Td>
                  ) : null}
                  {showBags ? <Td>{format.quantity(m.purchaseQuantity ?? '0')}</Td> : null}
                  <Td>
                    <Money value={m.salesAmount} />
                  </Td>
                  <Td>{format.quantity(m.salesQuantity)}</Td>
                  <Td>
                    <Money value={m.collectionAmount} />
                  </Td>
                  <Td>
                    <Money value={m.expenseAmount} />
                  </Td>
                  {showCommission ? (
                    <Td>
                      <MoneyOrDash value={m.commissionAmount} />
                    </Td>
                  ) : null}
                  {showDue ? (
                    <Td>
                      <MoneyOrDash value={m.dueAtEnd} />
                    </Td>
                  ) : null}
                  {showAdvance ? (
                    <Td>
                      <MoneyOrDash value={m.advanceAtEnd} />
                    </Td>
                  ) : null}
                  {showDue ? (
                    <Td>
                      <CheckCell value={m.dueCheck} />
                    </Td>
                  ) : null}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={REPORT_TABLE.total}>
                <th scope="row" className="px-4 py-3">
                  {t('total')}
                </th>
                <td className="px-4 py-3" />
                {showPurchase ? (
                  <Td>
                    <MoneyOrDash value={data.totals.purchaseAmount} />
                  </Td>
                ) : null}
                {showBags ? <Td>{format.quantity(data.totals.purchaseQuantity ?? '0')}</Td> : null}
                <Td>
                  <Money value={data.totals.salesAmount} />
                </Td>
                <Td>{format.quantity(data.totals.salesQuantity)}</Td>
                <Td>
                  <Money value={data.totals.collectionAmount} />
                </Td>
                <Td>
                  <Money value={data.totals.expenseAmount} />
                </Td>
                {showCommission ? (
                  <Td>
                    <MoneyOrDash value={data.totals.commissionAmount} />
                  </Td>
                ) : null}
                {showDue ? (
                  <Td>
                    <MoneyOrDash value={data.totals.dueAtEnd} />
                  </Td>
                ) : null}
                {showAdvance ? (
                  <Td>
                    <MoneyOrDash value={data.totals.advanceAtEnd} />
                  </Td>
                ) : null}
                {showDue ? <td className="px-4 py-3" /> : null}
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <ul className="space-y-2">
          {data.months.map((m) => (
            <li
              key={m.period}
              className="rounded-card border border-[var(--rpt-card-border)] bg-[var(--rpt-card-bg)] p-2"
            >
              <div className="flex items-start justify-between gap-1.5">
                <span className="font-medium">{monthLabel(m.fiscalYear, m.month, locale)}</span>
                <SourceBadge source={m.source} />
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-1 text-sm">
                {showPurchase ? (
                  <Item label={t('columns.purchaseAmount')}>
                    <MoneyOrDash value={m.purchaseAmount} />
                  </Item>
                ) : null}
                {showBags ? (
                  <Item label={t('columns.purchaseQuantity')}>
                    {format.quantity(m.purchaseQuantity ?? '0')}
                  </Item>
                ) : null}
                <Item label={t('columns.salesAmount')}>
                  <Money value={m.salesAmount} />
                </Item>
                <Item label={t('columns.salesQuantity')}>{format.quantity(m.salesQuantity)}</Item>
                <Item label={t('columns.collectionAmount')}>
                  <Money value={m.collectionAmount} />
                </Item>
                <Item label={t('columns.expenseAmount')}>
                  <Money value={m.expenseAmount} />
                </Item>
                {showCommission ? (
                  <Item label={t('columns.commissionAmount')}>
                    <MoneyOrDash value={m.commissionAmount} />
                  </Item>
                ) : null}
                {showDue ? (
                  <Item label={t('columns.dueAtEnd')}>
                    <MoneyOrDash value={m.dueAtEnd} />
                  </Item>
                ) : null}
                {showAdvance ? (
                  <Item label={t('columns.advanceAtEnd')}>
                    <MoneyOrDash value={m.advanceAtEnd} />
                  </Item>
                ) : null}
                {showDue ? (
                  <Item label={t('columns.dueCheck')}>
                    <CheckCell value={m.dueCheck} />
                  </Item>
                ) : null}
              </dl>
            </li>
          ))}
          <li
            className={cn(
              'rounded-card border border-[var(--rpt-card-border)] p-2',
              REPORT_TABLE.total,
            )}
          >
            <p>{t('total')}</p>
            <dl className="mt-2 grid grid-cols-2 gap-1 text-sm font-normal">
              {showPurchase ? (
                <Item label={t('columns.purchaseAmount')}>
                  <MoneyOrDash value={data.totals.purchaseAmount} />
                </Item>
              ) : null}
              {showBags ? (
                <Item label={t('columns.purchaseQuantity')}>
                  {format.quantity(data.totals.purchaseQuantity ?? '0')}
                </Item>
              ) : null}
              <Item label={t('columns.salesAmount')}>
                <Money value={data.totals.salesAmount} />
              </Item>
              <Item label={t('columns.salesQuantity')}>
                {format.quantity(data.totals.salesQuantity)}
              </Item>
              <Item label={t('columns.collectionAmount')}>
                <Money value={data.totals.collectionAmount} />
              </Item>
              <Item label={t('columns.expenseAmount')}>
                <Money value={data.totals.expenseAmount} />
              </Item>
              {showCommission ? (
                <Item label={t('columns.commissionAmount')}>
                  <MoneyOrDash value={data.totals.commissionAmount} />
                </Item>
              ) : null}
              {showDue ? (
                <Item label={t('columns.dueAtEnd')}>
                  <MoneyOrDash value={data.totals.dueAtEnd} />
                </Item>
              ) : null}
              {showAdvance ? (
                <Item label={t('columns.advanceAtEnd')}>
                  <MoneyOrDash value={data.totals.advanceAtEnd} />
                </Item>
              ) : null}
            </dl>
          </li>
        </ul>
      )}
      <p className="text-xs text-fg-muted">{t('footnote')}</p>
    </>
  );
}

function Th({ children }: { children: ReactNode }) {
  return (
    <th scope="col" className="px-4 py-3 text-right font-medium">
      {children}
    </th>
  );
}

function Td({ children }: { children: ReactNode }) {
  return <td className="px-4 py-3 text-right tabular-nums">{children}</td>;
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-fg-muted">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}
