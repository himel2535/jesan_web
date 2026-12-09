'use client';

import { Banknote, Package, ShoppingBag } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@/core/i18n/config';
import { useFormat } from '@/core/i18n/use-format';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { usePurchasesReport } from './api';
import { Money, useNameOf } from '../master-data/shared/display';
import { ReportPrintLink } from './print/sheet';
import { groupByParam, useBusinessDay, useSetFilters } from './shared';
import { monthName, ReportRangeFilter, useReportRange } from './report-range';
import {
  PURCHASES_REPORT_GROUP_BY,
  type PurchasesReportGroupBy,
  type PurchasesReportRow,
} from './types';
import {
  GroupBySelect,
  KpiCard,
  KpiGrid,
  ReportEmpty,
  ReportPage,
  ReportResult,
  ReportTable,
  ReportToolbar,
  usePreviousLabel,
  type ReportColumn,
  openingCells,
} from './ui/report-ui';

/**
 * Active purchases, one line per product of each purchase or grouped by date, month, supplier or
 * product (`report.view` + `purchase.view`). The unit price and money columns exist only when the
 * API sends them (`product.cost.view`). No supplier column on the lines: the owner reads supplier
 * by grouping instead.
 */
export function PurchasesReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tp = useTranslations('dealership.reports.purchases');
  const tk = useTranslations('dealership.reports.kpi');
  const day = useBusinessDay();
  const locale = useLocale() as Locale;
  const format = useFormat();
  const nameOf = useNameOf();
  const previousLabel = usePreviousLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam<PurchasesReportGroupBy>(
      params,
      'groupBy',
      PURCHASES_REPORT_GROUP_BY,
      'transaction',
    ),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = usePurchasesReport(slug, businessId, filters);

  return (
    <ReportPage
      icon={ShoppingBag}
      hue="green"
      title={tp('title')}
      subtitle={tp('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        <GroupBySelect
          value={filters.groupBy}
          options={PURCHASES_REPORT_GROUP_BY}
          labelOf={(g) => tp(`groupBy.${g}`)}
          onChange={(groupBy) => setFilters({ groupBy })}
        />
        <ReportRangeFilter state={range} />
      </ReportToolbar>
      <ReportResult query={query} cards={3}>
        {(data) => {
          const lines = data.groupBy === 'transaction';
          const showAmount = data.totalAmount !== undefined;
          const change = data.comparison?.change ?? {};
          const previous = previousLabel(data.comparison);
          const groupName = (key: string, label: string) =>
            data.groupBy === 'date'
              ? day(key)
              : data.groupBy === 'month'
                ? monthName(label.slice(0, 7), locale)
                : label;
          const columns: ReportColumn<PurchasesReportRow>[] = lines
            ? [
                { key: 'date', header: t('columns.date'), cell: (row) => day(row.date ?? '') },
                {
                  key: 'code',
                  header: t('columns.number'),
                  cell: (row) => row.code,
                  rowHeader: true,
                  mono: true,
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
                  header: tp('columns.group'),
                  cell: (row) => groupName(row.key, row.label),
                  rowHeader: true,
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
          if (showAmount && lines) {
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
            index === 0 ? (
              t('common.total')
            ) : column.key === 'count' ? (
              format.number(data.totalCount)
            ) : column.key === 'quantity' ? (
              format.quantity(data.totalQuantity)
            ) : column.key === 'amount' && data.totalAmount !== undefined ? (
              <Money key="amount" value={data.totalAmount} />
            ) : null,
          );
          // The typed opening-balance months: one row, on the first page only.
          const opening =
            data.opening && filters.page === 1
              ? openingCells(columns, t('common.opening'), {
                  quantity: format.quantity(data.opening.quantity),
                  amount:
                    data.opening.amount !== undefined ? (
                      <Money value={data.opening.amount} />
                    ) : null,
                })
              : null;
          return (
            <>
              <KpiGrid>
                {data.totalAmount !== undefined ? (
                  <KpiCard
                    hue="green"
                    icon={Banknote}
                    label={tk('amount')}
                    value={<Money value={data.totalAmount} />}
                    change={change.totalAmount}
                    previous={previous}
                  />
                ) : null}
                <KpiCard
                  hue="blue"
                  icon={Package}
                  label={tk('quantity')}
                  value={format.quantity(data.totalQuantity)}
                  change={change.totalQuantity}
                  previous={previous}
                />
                <KpiCard
                  hue="indigo"
                  icon={ShoppingBag}
                  label={tk('purchases')}
                  value={format.number(data.totalCount)}
                  change={change.totalCount}
                  previous={previous}
                />
              </KpiGrid>
              {data.items.length === 0 && !opening ? (
                <ReportEmpty />
              ) : (
                <>
                  <ReportTable
                    columns={columns}
                    rows={data.items}
                    rowKey={(row) => row.key}
                    opening={opening}
                    footer={footer}
                  />
                  <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
                </>
              )}
            </>
          );
        }}
      </ReportResult>
    </ReportPage>
  );
}
