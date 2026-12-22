'use client';

import { Landmark } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFormat } from '@/core/i18n/use-format';
import { DocSection } from '@/core/ui/print-document';
import { inputClass } from '@/core/ui/text-field';
import { useNameOf } from '../master-data/shared/display';
import { dateParam } from '../sales/shared';
import { usePeriodText } from '../statements/data';
import { useInvestmentReport } from './api';
import { PrintTable, ReportPrintLink, ReportSheet, SheetState } from './print/sheet';
import { useSetFilters } from './shared';
import type { InvestmentReportResponse } from './types';
import {
  KpiCard,
  KpiGrid,
  ReportPage,
  ReportResult,
  ReportSection,
  ReportTable,
  ReportToolbar,
  type ReportColumn,
} from './ui/report-ui';

interface Props {
  slug: string;
  businessId: string;
}

type InvestorRow = InvestmentReportResponse['investors'][number];
type BusinessRow = InvestmentReportResponse['businesses'][number];

function usePeriodFilters() {
  const params = useSearchParams();
  return { from: dateParam(params, 'from'), to: dateParam(params, 'to') };
}

/** The tables and totals, built once for the screen and the sheet. */
function useParts(data: InvestmentReportResponse, slug: string | null) {
  const t = useTranslations('dealership.reports.investment');
  const tc = useTranslations('dealership.capital');
  const format = useFormat();
  const nameOf = useNameOf();
  const investors: ReportColumn<InvestorRow>[] = [
    {
      key: 'name',
      header: t('investor'),
      rowHeader: true,
      cell: (r) =>
        slug === null ? (
          `${r.name} (${r.code})`
        ) : (
          <Link
            href={`/b/${encodeURIComponent(slug)}/capital/investors/${r.id}/print`}
            prefetch={false}
            className="underline"
          >
            {r.name} ({r.code})
          </Link>
        ),
    },
    {
      key: 'times',
      header: t('timesInvested'),
      align: 'right',
      cell: (r) => format.number(r.timesInvested),
    },
    { key: 'in', header: t('invested'), align: 'right', cell: (r) => format.money(r.invested) },
    {
      key: 'timesOut',
      header: t('timesWithdrawn'),
      align: 'right',
      cell: (r) => format.number(r.timesWithdrawn),
    },
    { key: 'out', header: t('withdrawn'), align: 'right', cell: (r) => format.money(r.withdrawn) },
    { key: 'net', header: t('net'), align: 'right', cell: (r) => format.money(r.net) },
  ];
  const businesses: ReportColumn<BusinessRow>[] = [
    { key: 'business', header: t('business'), rowHeader: true, cell: (r) => nameOf(r.business) },
    { key: 'side', header: t('direction'), cell: (r) => tc(`transfers.sides.${r.side}`) },
    { key: 'kind', header: t('type'), cell: (r) => tc(`transfers.kinds.${r.kind}`) },
    { key: 'count', header: t('times'), align: 'right', cell: (r) => format.number(r.count) },
    { key: 'amount', header: t('amount'), align: 'right', cell: (r) => format.money(r.amount) },
  ];
  const totals = [
    { key: 'invested', label: t('invested'), value: format.money(data.totals.invested) },
    { key: 'withdrawn', label: t('withdrawn'), value: format.money(data.totals.withdrawn) },
    { key: 'net', label: t('net'), value: format.money(data.totals.net) },
  ];
  const loans = [
    { key: 'taken', label: t('loanTaken'), value: format.money(data.loans.taken) },
    { key: 'repaid', label: t('loanRepaid'), value: format.money(data.loans.repaid) },
    { key: 'due', label: t('loanDue'), value: format.money(data.loans.outstanding) },
  ];
  const investorFooter = [
    t('total'),
    null,
    format.money(data.totals.invested),
    null,
    format.money(data.totals.withdrawn),
    format.money(data.totals.net),
  ];
  return { investors, businesses, totals, loans, investorFooter };
}

/** Who invested and withdrew, what moved between businesses, and the loans (`capital.view`). */
export function InvestmentReport({ slug, businessId }: Props) {
  const t = useTranslations('dealership.reports.investment');
  const id = useId();
  const filters = usePeriodFilters();
  const setFilters = useSetFilters();
  const query = useInvestmentReport(slug, businessId, filters);
  const dateInput = (key: 'from' | 'to') => (
    <div>
      <label htmlFor={`${id}-${key}`} className="mb-1.5 block text-sm font-medium text-fg">
        {t(key)}
      </label>
      <input
        id={`${id}-${key}`}
        type="date"
        value={filters[key] ?? ''}
        onChange={(e) => setFilters({ [key]: e.target.value || undefined })}
        className={inputClass}
      />
    </div>
  );
  return (
    <ReportPage
      icon={Landmark}
      hue="indigo"
      title={t('title')}
      subtitle={t('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        {dateInput('from')}
        {dateInput('to')}
      </ReportToolbar>
      <ReportResult query={query} cards={3}>
        {(data) => <Screen data={data} slug={slug} />}
      </ReportResult>
    </ReportPage>
  );
}

function Screen({ data, slug }: { data: InvestmentReportResponse; slug: string }) {
  const t = useTranslations('dealership.reports.investment');
  const parts = useParts(data, slug);
  const cards = (items: typeof parts.totals) => (
    <KpiGrid>
      {items.map((item) => (
        <KpiCard
          key={item.key}
          hue="indigo"
          icon={Landmark}
          label={item.label}
          value={item.value}
        />
      ))}
    </KpiGrid>
  );
  return (
    <>
      {cards(parts.totals)}
      <ReportSection title={t('investors')}>
        {data.investors.length === 0 ? (
          <p className="text-sm text-fg-muted">{t('noInvestors')}</p>
        ) : (
          <ReportTable
            columns={parts.investors}
            rows={data.investors}
            rowKey={(r) => r.id}
            footer={parts.investorFooter}
          />
        )}
      </ReportSection>
      {data.businesses.length > 0 ? (
        <ReportSection title={t('businesses')}>
          <ReportTable
            columns={parts.businesses}
            rows={data.businesses}
            rowKey={(r) => `${r.business.slug}-${r.side}-${r.kind}`}
          />
        </ReportSection>
      ) : null}
      <ReportSection title={t('loans')}>{cards(parts.loans)}</ReportSection>
    </>
  );
}

export function InvestmentPrint({ slug, businessId }: Props) {
  const filters = usePeriodFilters();
  const query = useInvestmentReport(slug, businessId, filters);
  if (!query.data) return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  return <Sheet data={query.data} />;
}

function Sheet({ data }: { data: InvestmentReportResponse }) {
  const t = useTranslations('dealership.reports.investment');
  const period = usePeriodText();
  const parts = useParts(data, null);
  return (
    <ReportSheet
      wide
      title={t('title')}
      period={period(data.from ?? undefined, data.to ?? undefined)}
      kpis={[...parts.totals, ...parts.loans]}
    >
      <DocSection title={t('investors')} long>
        <PrintTable
          label={t('investors')}
          columns={parts.investors}
          rows={data.investors}
          rowKey={(r) => r.id}
          footer={parts.investorFooter}
        />
      </DocSection>
      {data.businesses.length > 0 ? (
        <DocSection title={t('businesses')} long>
          <PrintTable
            label={t('businesses')}
            columns={parts.businesses}
            rows={data.businesses}
            rowKey={(r) => `${r.business.slug}-${r.side}-${r.kind}`}
          />
        </DocSection>
      ) : null}
    </ReportSheet>
  );
}
