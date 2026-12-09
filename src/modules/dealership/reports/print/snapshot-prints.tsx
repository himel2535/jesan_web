'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@/core/i18n/config';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { sameMoney } from '@/core/lib/money';
import { DocTotalBar } from '@/core/ui/print-document';
import { Money, useNameOf } from '../../master-data/shared/display';
import { fiscalYearLabel, monthLabel } from '../../fiscal-period';
import { useUnitInfo } from '../../sales/shared';
import { useDuesReport, useFiscalYearReport, useStockReport } from '../api';
import { useFiscalYearParam } from '../fiscal-year-report';
import { useBusinessDay } from '../shared';
import type { DuesReportRow, FiscalYearMonth, StockReportRow } from '../types';
import { PrintTable, ReportSheet, SheetState, type PrintColumn } from './sheet';

/** Dues have no period: the sheet is the balances as they stand today. */
export function DuesPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tc = useTranslations('dealership.common');
  const td = useTranslations('dealership.reports.dues');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const query = useDuesReport(slug, businessId, { page: 1, all: true });
  if (query.isPending || query.isError) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  const money = (pick: (row: DuesReportRow) => string) =>
    function MoneyCell(row: DuesReportRow) {
      return <Money value={pick(row)} />;
    };
  const columns: PrintColumn<DuesReportRow>[] = [
    { key: 'code', header: tc('code'), cell: (row) => row.code },
    { key: 'name', header: tc('name'), cell: (row) => nameOf(row) },
    {
      key: 'due',
      header: td('columns.dueAmount'),
      align: 'right',
      cell: money((row) => row.dueAmount),
    },
    {
      key: 'advance',
      header: td('columns.advanceAmount'),
      align: 'right',
      cell: money((row) => row.advanceAmount),
    },
    {
      key: 'd0To7',
      header: td('aging.d0To7'),
      align: 'right',
      cell: money((row) => row.aging.d0To7),
    },
    {
      key: 'd8To30',
      header: td('aging.d8To30'),
      align: 'right',
      cell: money((row) => row.aging.d8To30),
    },
    {
      key: 'd30Plus',
      header: td('aging.d30Plus'),
      align: 'right',
      cell: money((row) => row.aging.d30Plus),
    },
  ];
  const footer = [
    t('common.total'),
    null,
    format.money(data.totalDue),
    format.money(data.totalAdvance),
    null,
    null,
    null,
  ];

  return (
    <ReportSheet
      wide
      title={td('title')}
      facts={[{ label: t('print.asOf'), value: day(businessToday()) }]}
      kpis={[
        { key: 'due', label: td('totalDue'), value: format.money(data.totalDue) },
        { key: 'advance', label: td('totalAdvance'), value: format.money(data.totalAdvance) },
        {
          key: 'customers',
          label: t('kpi.customers'),
          value: format.number(data.total),
        },
      ]}
    >
      <PrintTable
        label={td('title')}
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.id}
        footer={footer}
      />
      <DocTotalBar label={td('totalDue')} value={format.money(data.totalDue)} />
    </ReportSheet>
  );
}

/** Stock has no period either: what is on hand today. */
export function StockPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tc = useTranslations('dealership.common');
  const ts = useTranslations('dealership.reports.stock');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const units = useUnitInfo(slug, businessId);
  const query = useStockReport(slug, businessId, { page: 1, all: true });
  if (query.isPending || query.isError || units.isPending) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const columns: PrintColumn<StockReportRow>[] = [
    { key: 'code', header: tc('code'), cell: (row) => row.code },
    { key: 'name', header: tc('name'), cell: (row) => nameOf(row) },
    { key: 'unit', header: ts('columns.unit'), cell: (row) => units.nameOf(row.unitKey) },
    {
      key: 'stock',
      header: ts('columns.currentStock'),
      align: 'right',
      cell: (row) => format.quantity(row.currentStock, units.decimalsOf(row.unitKey)),
    },
  ];

  return (
    <ReportSheet
      title={ts('title')}
      facts={[{ label: t('print.asOf'), value: day(businessToday()) }]}
    >
      <PrintTable
        label={ts('title')}
        columns={columns}
        rows={query.data.items}
        rowKey={(row) => row.id}
      />
    </ReportSheet>
  );
}

/**
 * The yearly update on paper: the same twelve months and the same permission-gated columns as
 * the screen (a column exists only when the API sent its field).
 */
export function FiscalYearPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports.fiscalYear');
  const tr = useTranslations('dealership.reports');
  const locale = useLocale() as Locale;
  const format = useFormat();
  const { fiscalYear } = useFiscalYearParam();
  const query = useFiscalYearReport(slug, businessId, fiscalYear);
  if (query.isPending || query.isError) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  const first = data.months[0];
  const has = (key: keyof FiscalYearMonth) => first !== undefined && key in first;
  const moneyOrDash = (value: string | null | undefined) =>
    value === null || value === undefined ? '—' : format.money(value);

  type Column = PrintColumn<FiscalYearMonth> & { total?: string };
  const columns: Column[] = [
    {
      key: 'month',
      header: t('columns.month'),
      cell: (m) => monthLabel(m.fiscalYear, m.month, locale),
    },
    { key: 'source', header: t('columns.source'), cell: (m) => t(`source.${m.source}`) },
  ];
  if (has('purchaseAmount')) {
    columns.push({
      key: 'purchaseAmount',
      header: t('columns.purchaseAmount'),
      align: 'right',
      cell: (m) => moneyOrDash(m.purchaseAmount),
      total: moneyOrDash(data.totals.purchaseAmount),
    });
  }
  if (has('purchaseQuantity')) {
    columns.push({
      key: 'purchaseQuantity',
      header: t('columns.purchaseQuantity'),
      align: 'right',
      cell: (m) => format.quantity(m.purchaseQuantity ?? '0'),
      total: format.quantity(data.totals.purchaseQuantity ?? '0'),
    });
  }
  columns.push(
    {
      key: 'salesAmount',
      header: t('columns.salesAmount'),
      align: 'right',
      cell: (m) => format.money(m.salesAmount),
      total: format.money(data.totals.salesAmount),
    },
    {
      key: 'salesQuantity',
      header: t('columns.salesQuantity'),
      align: 'right',
      cell: (m) => format.quantity(m.salesQuantity),
      total: format.quantity(data.totals.salesQuantity),
    },
    {
      key: 'collectionAmount',
      header: t('columns.collectionAmount'),
      align: 'right',
      cell: (m) => format.money(m.collectionAmount),
      total: format.money(data.totals.collectionAmount),
    },
    {
      key: 'expenseAmount',
      header: t('columns.expenseAmount'),
      align: 'right',
      cell: (m) => format.money(m.expenseAmount),
      total: format.money(data.totals.expenseAmount),
    },
  );
  if (has('commissionAmount')) {
    columns.push({
      key: 'commissionAmount',
      header: t('columns.commissionAmount'),
      align: 'right',
      cell: (m) => moneyOrDash(m.commissionAmount),
      total: moneyOrDash(data.totals.commissionAmount),
    });
  }
  if (has('dueAtEnd')) {
    columns.push(
      {
        key: 'dueAtEnd',
        header: t('columns.dueAtEnd'),
        align: 'right',
        cell: (m) => moneyOrDash(m.dueAtEnd),
        total: moneyOrDash(data.totals.dueAtEnd),
      },
      ...(has('advanceAtEnd')
        ? [
            {
              key: 'advanceAtEnd',
              header: t('columns.advanceAtEnd'),
              align: 'right' as const,
              cell: (m: FiscalYearMonth) => moneyOrDash(m.advanceAtEnd),
              total: moneyOrDash(data.totals.advanceAtEnd),
            },
          ]
        : []),
      {
        key: 'dueCheck',
        header: t('columns.dueCheck'),
        align: 'right',
        cell: (m) =>
          m.dueCheck === null || m.dueCheck === undefined
            ? '—'
            : sameMoney(m.dueCheck, '0')
              ? t('checkOk')
              : format.money(m.dueCheck),
      },
    );
  }
  const footer = columns.map((column, index) => (index === 0 ? t('total') : column.total));

  return (
    <ReportSheet
      wide
      title={tr('nav.fiscalYear')}
      period={fiscalYearLabel(fiscalYear, locale)}
      kpis={[
        {
          key: 'sales',
          label: t('columns.salesAmount'),
          value: format.money(data.totals.salesAmount),
          change: data.change?.salesAmount,
        },
        ...(data.totals.purchaseAmount !== undefined
          ? [
              {
                key: 'purchases',
                label: t('columns.purchaseAmount'),
                value: format.money(data.totals.purchaseAmount),
                change: data.change?.purchaseAmount,
              },
            ]
          : []),
        {
          key: 'collections',
          label: t('columns.collectionAmount'),
          value: format.money(data.totals.collectionAmount),
          change: data.change?.collectionAmount,
        },
        {
          key: 'expenses',
          label: t('columns.expenseAmount'),
          value: format.money(data.totals.expenseAmount),
          change: data.change?.expenseAmount,
          risingIsBad: true,
        },
        ...(data.totals.commissionAmount !== undefined
          ? [
              {
                key: 'commission',
                label: t('columns.commissionAmount'),
                value: format.money(data.totals.commissionAmount),
                change: data.change?.commissionAmount,
              },
            ]
          : []),
      ]}
    >
      <PrintTable
        label={t('title')}
        columns={columns}
        rows={data.months}
        rowKey={(m) => String(m.period)}
        footer={footer}
      />
      {has('dueAtEnd') ? <p className="text-xs text-doc-muted">{t('footnote')}</p> : null}
    </ReportSheet>
  );
}
