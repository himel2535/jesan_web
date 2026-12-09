'use client';

import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@/core/i18n/config';
import { useFormat } from '@/core/i18n/use-format';
import { DocTotalBar } from '@/core/ui/print-document';
import { Money, useNameOf } from '../../master-data/shared/display';
import { useMethodLabel, useUnitInfo } from '../../sales/shared';
import {
  useCollectionsReport,
  useCommissionReport,
  useExpensesReport,
  usePurchasesReport,
  useSalesReport,
  useStockMovementsReport,
} from '../api';
import { monthName, usePeriodLabel, useReportRange } from '../report-range';
import { groupByParam, useBusinessDay, useKindLabel } from '../shared';
import {
  COLLECTIONS_GROUP_BY,
  COMMISSION_REPORT_GROUP_BY,
  EXPENSES_REPORT_GROUP_BY,
  PURCHASES_REPORT_GROUP_BY,
  SALES_GROUP_BY,
  type CollectionsGroupBy,
  type CollectionsReportRow,
  type CommissionReportGroupBy,
  type CommissionReportRow,
  type ExpensesReportGroupBy,
  type ExpensesReportRow,
  type PurchasesReportGroupBy,
  type PurchasesReportRow,
  type SalesGroupBy,
  type SalesReportRow,
  type StockMovementsRow,
} from '../types';
import { PrintTable, ReportSheet, SheetState, type PrintColumn } from './sheet';
import { openingCells } from '../ui/report-ui';

/**
 * The period and grouping a print was opened with: the same URL as the report page, so the sheet
 * is exactly what was on screen, only with every row (`all: true`).
 */
function usePrintGrouping<T extends string>(allowed: readonly T[]) {
  const params = useSearchParams();
  const range = useReportRange();
  // Like the page: one line per record unless another grouping was picked.
  const groupBy = groupByParam<T>(params, 'groupBy', allowed, 'transaction' as T);
  return { range, groupBy };
}

/** A grouped row's name: a day or a month in words, else what the API named it. */
function useGroupName() {
  const day = useBusinessDay();
  const locale = useLocale() as Locale;
  return (groupBy: string, key: string, label?: string) => {
    if (groupBy === 'date') return day(key);
    if (groupBy === 'month') return monthName((label ?? key).slice(0, 7), locale);
    return label ?? key;
  };
}

export function SalesPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tk = useTranslations('dealership.reports.kpi');
  const ts = useTranslations('dealership.reports.sales');
  const format = useFormat();
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const groupName = useGroupName();
  const periodLabel = usePeriodLabel();
  const { range, groupBy: asked } = usePrintGrouping<SalesGroupBy>(SALES_GROUP_BY);
  const query = useSalesReport(slug, businessId, {
    groupBy: asked,
    from: range.from,
    to: range.to,
    page: 1,
    all: true,
  });
  if (query.isPending || query.isError) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  // What the API answered for, so the columns always fit the rows.
  const groupBy = data.groupBy;
  const lines = groupBy === 'transaction';
  const columns: PrintColumn<SalesReportRow>[] = lines
    ? [
        { key: 'date', header: t('columns.date'), cell: (row) => day(row.date ?? '') },
        { key: 'code', header: t('columns.number'), cell: (row) => row.code },
        {
          key: 'customer',
          header: t('columns.customer'),
          cell: (row) => (row.customer ? nameOf(row.customer) : '—'),
        },
        {
          key: 'product',
          header: t('columns.product'),
          cell: (row) => (row.product ? nameOf(row.product) : '—'),
        },
      ]
    : [
        {
          key: 'group',
          header: ts(`groupBy.${groupBy}`),
          cell: (row) => groupName(groupBy, row.key, row.label),
        },
      ];
  columns.push({
    key: 'quantity',
    header: ts('columns.quantity'),
    align: 'right',
    cell: (row) => format.quantity(row.quantity),
  });
  if (lines) {
    columns.push({
      key: 'unitPrice',
      header: t('columns.unitPrice'),
      align: 'right',
      cell: (row) => (row.unitPrice === undefined ? '—' : <Money value={row.unitPrice} />),
    });
  }
  columns.push({
    key: 'amount',
    header: ts('columns.amount'),
    align: 'right',
    cell: (row) => <Money value={row.amount} />,
  });
  const footer = columns.map((column, index) =>
    index === 0
      ? t('common.total')
      : column.key === 'quantity'
        ? format.quantity(data.totalQuantity)
        : column.key === 'amount'
          ? format.money(data.totalAmount)
          : null,
  );

  return (
    <ReportSheet
      title={ts('title')}
      period={periodLabel(range)}
      facts={[{ label: t('print.groupBy'), value: ts(`groupBy.${groupBy}`) }]}
      kpis={[
        {
          key: 'amount',
          label: tk('amount'),
          value: format.money(data.totalAmount),
          change: data.comparison?.change.totalAmount,
        },
        {
          key: 'quantity',
          label: tk('quantity'),
          value: format.quantity(data.totalQuantity),
          change: data.comparison?.change.totalQuantity,
        },
        ...(data.totalCount !== undefined
          ? [
              {
                key: 'count',
                label: tk('deliveries'),
                value: format.number(data.totalCount),
                change: data.comparison?.change.totalCount,
              },
            ]
          : []),
      ]}
    >
      <PrintTable
        label={ts('title')}
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.key}
        opening={
          data.opening
            ? openingCells(columns, t('common.opening'), {
                quantity: data.opening.quantity ? format.quantity(data.opening.quantity) : null,
                amount: format.money(data.opening.amount),
              })
            : null
        }
        footer={footer}
      />
      <DocTotalBar label={ts('totalAmount')} value={format.money(data.totalAmount)} />
    </ReportSheet>
  );
}

export function CollectionsPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tk = useTranslations('dealership.reports.kpi');
  const tc = useTranslations('dealership.reports.collections');
  const format = useFormat();
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const groupName = useGroupName();
  const periodLabel = usePeriodLabel();
  const { range, groupBy: asked } = usePrintGrouping<CollectionsGroupBy>(COLLECTIONS_GROUP_BY);
  const query = useCollectionsReport(slug, businessId, {
    groupBy: asked,
    from: range.from,
    to: range.to,
    page: 1,
    all: true,
  });
  if (query.isPending || query.isError) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  // What the API answered for, so the columns always fit the rows.
  const groupBy = data.groupBy;
  const columns: PrintColumn<CollectionsReportRow>[] =
    groupBy === 'transaction'
      ? [
          { key: 'date', header: t('columns.date'), cell: (row) => day(row.date ?? '') },
          { key: 'code', header: t('columns.number'), cell: (row) => row.code },
          {
            key: 'customer',
            header: t('columns.customer'),
            cell: (row) => (row.customer ? nameOf(row.customer) : '—'),
          },
          {
            key: 'method',
            header: t('columns.method'),
            cell: (row) => methodLabel(row.method ?? ''),
          },
        ]
      : [
          {
            key: 'group',
            header: tc(`groupBy.${groupBy}`),
            cell: (row) =>
              groupBy === 'method' ? methodLabel(row.key) : groupName(groupBy, row.key),
          },
          {
            key: 'count',
            header: tc('columns.count'),
            align: 'right',
            cell: (row) => format.number(row.count),
          },
        ];
  columns.push({
    key: 'amount',
    header: tc('columns.amount'),
    align: 'right',
    cell: (row) => <Money value={row.amount} />,
  });

  return (
    <ReportSheet
      title={tc('title')}
      period={periodLabel(range)}
      facts={[{ label: t('print.groupBy'), value: tc(`groupBy.${groupBy}`) }]}
      kpis={[
        {
          key: 'amount',
          label: tk('amount'),
          value: format.money(data.totalAmount),
          change: data.comparison?.change.totalAmount,
        },
        ...(data.totalCount !== undefined
          ? [
              {
                key: 'count',
                label: tk('collections'),
                value: format.number(data.totalCount),
                change: data.comparison?.change.totalCount,
              },
            ]
          : []),
      ]}
    >
      <PrintTable
        label={tc('title')}
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.key}
        opening={
          data.opening
            ? openingCells(columns, t('common.opening'), {
                amount: format.money(data.opening.amount),
              })
            : null
        }
        footer={totalsFooter(columns, t('common.total'), format.money(data.totalAmount))}
      />
      <DocTotalBar label={tc('totalAmount')} value={format.money(data.totalAmount)} />
    </ReportSheet>
  );
}

export function ExpensesPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tk = useTranslations('dealership.reports.kpi');
  const te = useTranslations('dealership.reports.expenses');
  const format = useFormat();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const groupName = useGroupName();
  const periodLabel = usePeriodLabel();
  const { range, groupBy: asked } =
    usePrintGrouping<ExpensesReportGroupBy>(EXPENSES_REPORT_GROUP_BY);
  const query = useExpensesReport(slug, businessId, {
    groupBy: asked,
    from: range.from,
    to: range.to,
    all: true,
  });
  if (query.isPending || query.isError) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  // What the API answered for, so the columns always fit the rows.
  const groupBy = data.groupBy;
  const columns: PrintColumn<ExpensesReportRow>[] =
    groupBy === 'transaction'
      ? [
          { key: 'date', header: t('columns.date'), cell: (row) => day(row.date ?? '') },
          { key: 'code', header: t('columns.number'), cell: (row) => row.code },
          {
            key: 'category',
            header: t('columns.category'),
            cell: (row) => (
              <>
                {row.label}
                {row.note ? <span className="block text-xs text-doc-muted">{row.note}</span> : null}
              </>
            ),
          },
          {
            key: 'method',
            header: t('columns.method'),
            cell: (row) => methodLabel(row.method ?? ''),
          },
        ]
      : [
          {
            key: 'group',
            header: te(`groupBy.${groupBy}`),
            cell: (row) => groupName(groupBy, row.key, row.label),
          },
          {
            key: 'count',
            header: te('columns.count'),
            align: 'right',
            cell: (row) => format.number(row.count),
          },
        ];
  columns.push({
    key: 'amount',
    header: te('columns.amount'),
    align: 'right',
    cell: (row) => <Money value={row.amount} />,
  });

  return (
    <ReportSheet
      title={te('title')}
      period={periodLabel(range)}
      facts={[{ label: t('print.groupBy'), value: te(`groupBy.${groupBy}`) }]}
      kpis={[
        {
          key: 'amount',
          label: tk('amount'),
          value: format.money(data.totalAmount),
          change: data.comparison?.change.totalAmount,
          risingIsBad: true,
        },
        ...(data.totalCount !== undefined
          ? [
              {
                key: 'count',
                label: tk('expenses'),
                value: format.number(data.totalCount),
                change: data.comparison?.change.totalCount,
                risingIsBad: true,
              },
            ]
          : []),
      ]}
    >
      <PrintTable
        label={te('title')}
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.key}
        opening={
          data.opening
            ? openingCells(columns, t('common.opening'), {
                amount: format.money(data.opening.amount),
              })
            : null
        }
        footer={totalsFooter(columns, t('common.total'), format.money(data.totalAmount))}
      />
      <DocTotalBar label={te('totalAmount')} value={format.money(data.totalAmount)} />
    </ReportSheet>
  );
}

export function PurchasesPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tk = useTranslations('dealership.reports.kpi');
  const tp = useTranslations('dealership.reports.purchases');
  const format = useFormat();
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const groupName = useGroupName();
  const periodLabel = usePeriodLabel();
  const { range, groupBy: asked } =
    usePrintGrouping<PurchasesReportGroupBy>(PURCHASES_REPORT_GROUP_BY);
  const query = usePurchasesReport(slug, businessId, {
    groupBy: asked,
    from: range.from,
    to: range.to,
    page: 1,
    all: true,
  });
  if (query.isPending || query.isError) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  // What the API answered for, so the columns always fit the rows.
  const groupBy = data.groupBy;
  // Cost is the API's to give: no `totalAmount`, no money column at all.
  const showAmount = data.totalAmount !== undefined;
  const columns: PrintColumn<PurchasesReportRow>[] =
    groupBy === 'transaction'
      ? [
          { key: 'date', header: t('columns.date'), cell: (row) => day(row.date ?? '') },
          { key: 'code', header: t('columns.number'), cell: (row) => row.code },
          {
            key: 'product',
            header: t('columns.product'),
            cell: (row) => (row.product ? nameOf(row.product) : '—'),
          },
        ]
      : [
          {
            key: 'group',
            header: tp(`groupBy.${groupBy}`),
            cell: (row) => groupName(groupBy, row.key, row.label),
          },
          {
            key: 'count',
            header: tp('columns.count'),
            align: 'right',
            cell: (row) => format.number(row.count),
          },
        ];
  columns.push({
    key: 'quantity',
    header: tp('columns.quantity'),
    align: 'right',
    cell: (row) => format.quantity(row.quantity),
  });
  if (showAmount && groupBy === 'transaction') {
    columns.push({
      key: 'unitPrice',
      header: t('columns.unitPrice'),
      align: 'right',
      cell: (row) => (row.unitPrice === undefined ? '—' : <Money value={row.unitPrice} />),
    });
  }
  if (showAmount) {
    columns.push({
      key: 'amount',
      header: tp('columns.amount'),
      align: 'right',
      cell: (row) => (row.amount === undefined ? '—' : <Money value={row.amount} />),
    });
  }
  const footer = columns.map((column, index) =>
    index === 0
      ? t('common.total')
      : column.key === 'count'
        ? format.number(data.totalCount)
        : column.key === 'quantity'
          ? format.quantity(data.totalQuantity)
          : column.key === 'amount' && data.totalAmount !== undefined
            ? format.money(data.totalAmount)
            : null,
  );

  return (
    <ReportSheet
      title={tp('title')}
      period={periodLabel(range)}
      facts={[{ label: t('print.groupBy'), value: tp(`groupBy.${groupBy}`) }]}
      kpis={[
        ...(data.totalAmount !== undefined
          ? [
              {
                key: 'amount',
                label: tk('amount'),
                value: format.money(data.totalAmount),
                change: data.comparison?.change.totalAmount,
              },
            ]
          : []),
        {
          key: 'quantity',
          label: tk('quantity'),
          value: format.quantity(data.totalQuantity),
          change: data.comparison?.change.totalQuantity,
        },
        {
          key: 'count',
          label: tk('purchases'),
          value: format.number(data.totalCount),
          change: data.comparison?.change.totalCount,
        },
      ]}
    >
      <PrintTable
        label={tp('title')}
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.key}
        opening={
          data.opening
            ? openingCells(columns, t('common.opening'), {
                quantity: format.quantity(data.opening.quantity),
                amount:
                  data.opening.amount !== undefined ? format.money(data.opening.amount) : null,
              })
            : null
        }
        footer={footer}
      />
      {data.totalAmount !== undefined ? (
        <DocTotalBar label={t('common.total')} value={format.money(data.totalAmount)} />
      ) : null}
    </ReportSheet>
  );
}

export function CommissionPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tk = useTranslations('dealership.reports.kpi');
  const tm = useTranslations('dealership.reports.commission');
  const format = useFormat();
  const day = useBusinessDay();
  const groupName = useGroupName();
  const periodLabel = usePeriodLabel();
  const { range, groupBy: asked } = usePrintGrouping<CommissionReportGroupBy>(
    COMMISSION_REPORT_GROUP_BY,
  );
  const query = useCommissionReport(slug, businessId, {
    groupBy: asked,
    from: range.from,
    to: range.to,
    page: 1,
    all: true,
  });
  if (query.isPending || query.isError) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const data = query.data;
  // What the API answered for, so the columns always fit the rows.
  const groupBy = data.groupBy;
  const columns: PrintColumn<CommissionReportRow>[] =
    groupBy === 'transaction'
      ? [
          { key: 'date', header: t('columns.date'), cell: (row) => day(row.date ?? '') },
          { key: 'note', header: tm('columns.note'), cell: (row) => row.note ?? '—' },
        ]
      : [
          {
            key: 'group',
            header: tm(`groupBy.${groupBy}`),
            cell: (row) => groupName(groupBy, row.key),
          },
          {
            key: 'count',
            header: tm('columns.count'),
            align: 'right',
            cell: (row) => format.number(row.count),
          },
        ];
  columns.push({
    key: 'amount',
    header: tm('columns.amount'),
    align: 'right',
    cell: (row) => <Money value={row.amount} />,
  });

  return (
    <ReportSheet
      title={tm('title')}
      period={periodLabel(range)}
      facts={[{ label: t('print.groupBy'), value: tm(`groupBy.${groupBy}`) }]}
      kpis={[
        {
          key: 'amount',
          label: tk('amount'),
          value: format.money(data.totalAmount),
          change: data.comparison?.change.totalAmount,
        },
        ...(data.totalCount !== undefined
          ? [
              {
                key: 'count',
                label: tk('receipts'),
                value: format.number(data.totalCount),
                change: data.comparison?.change.totalCount,
              },
            ]
          : []),
      ]}
    >
      <PrintTable
        label={tm('title')}
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.key}
        opening={
          data.opening
            ? openingCells(columns, t('common.opening'), {
                amount: format.money(data.opening.amount),
              })
            : null
        }
        footer={totalsFooter(columns, t('common.total'), format.money(data.totalAmount))}
      />
      <DocTotalBar label={t('common.total')} value={format.money(data.totalAmount)} />
    </ReportSheet>
  );
}

export function StockMovementsPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const tc = useTranslations('dealership.common');
  const tm = useTranslations('dealership.reports.stockMovements');
  const format = useFormat();
  const nameOf = useNameOf();
  const kindLabel = useKindLabel();
  const units = useUnitInfo(slug, businessId);
  const periodLabel = usePeriodLabel();
  const range = useReportRange();
  const query = useStockMovementsReport(slug, businessId, {
    from: range.from,
    to: range.to,
    page: 1,
    all: true,
  });
  if (query.isPending || query.isError || units.isPending) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  const columns: PrintColumn<StockMovementsRow>[] = [
    { key: 'code', header: tc('code'), cell: (row) => row.code },
    { key: 'name', header: tc('name'), cell: (row) => nameOf(row) },
    { key: 'unit', header: tm('columns.unit'), cell: (row) => units.nameOf(row.unitKey) },
    {
      key: 'kinds',
      header: tm('title'),
      cell: (row) =>
        row.byKind
          .map(
            (k) =>
              `${kindLabel(k.kind)}: ${format.quantity(k.quantity, units.decimalsOf(row.unitKey))}`,
          )
          .join(' · ') || '—',
    },
    {
      key: 'net',
      header: tm('columns.net'),
      align: 'right',
      cell: (row) => format.quantity(row.net, units.decimalsOf(row.unitKey)),
    },
  ];

  return (
    <ReportSheet title={tm('title')} period={periodLabel(range)}>
      <PrintTable
        label={tm('title')}
        columns={columns}
        rows={query.data.items}
        rowKey={(row) => row.productId}
      />
    </ReportSheet>
  );
}

/** "Total" under the first column and the amount under the last; nothing in between. */
function totalsFooter<R>(columns: readonly PrintColumn<R>[], label: string, amount: string) {
  return columns.map((_, index) =>
    index === 0 ? label : index === columns.length - 1 ? amount : null,
  );
}
