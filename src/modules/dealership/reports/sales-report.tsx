'use client';

import { Package, ShoppingCart, Truck } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useSalesReport } from './api';
import { Money, useNameOf } from '../master-data/shared/display';
import { ReportPrintLink } from './print/sheet';
import { groupByParam, useBusinessDay, useSetFilters } from './shared';
import { ReportRangeFilter, useReportRange } from './report-range';
import { SALES_GROUP_BY, type SalesGroupBy, type SalesReportRow } from './types';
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
 * Active deliveries, one line each or grouped by date/customer/product/category (`report.view`).
 * A single day opens one line per delivery: the daily sales report.
 */
export function SalesReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const ts = useTranslations('dealership.reports.sales');
  const tk = useTranslations('dealership.reports.kpi');
  const day = useBusinessDay();
  const format = useFormat();
  const nameOf = useNameOf();
  const previousLabel = usePreviousLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam<SalesGroupBy>(params, 'groupBy', SALES_GROUP_BY, 'transaction'),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useSalesReport(slug, businessId, filters);

  return (
    <ReportPage
      icon={ShoppingCart}
      hue="blue"
      title={ts('title')}
      subtitle={ts('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        <GroupBySelect
          value={filters.groupBy}
          options={SALES_GROUP_BY}
          labelOf={(g) => ts(`groupBy.${g}`)}
          onChange={(groupBy) => setFilters({ groupBy })}
        />
        <ReportRangeFilter state={range} />
      </ReportToolbar>
      <ReportResult query={query} cards={3}>
        {(data) => {
          const lines = data.groupBy === 'transaction';
          const change = data.comparison?.change ?? {};
          const previous = previousLabel(data.comparison);
          const columns: ReportColumn<SalesReportRow>[] = lines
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
                  header: ts('columns.group'),
                  cell: (row) => (data.groupBy === 'date' ? day(row.key) : row.label),
                  rowHeader: true,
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
          // The typed opening-balance months: one row, on the first page only.
          const opening =
            data.opening && filters.page === 1
              ? openingCells(columns, t('common.opening'), {
                  quantity: data.opening.quantity ? format.quantity(data.opening.quantity) : null,
                  amount: <Money value={data.opening.amount} />,
                })
              : null;
          return (
            <>
              <KpiGrid>
                <KpiCard
                  hue="blue"
                  icon={ShoppingCart}
                  label={tk('amount')}
                  value={<Money value={data.totalAmount} />}
                  change={change.totalAmount}
                  previous={previous}
                />
                <KpiCard
                  hue="green"
                  icon={Package}
                  label={tk('quantity')}
                  value={format.quantity(data.totalQuantity)}
                  change={change.totalQuantity}
                  previous={previous}
                />
                {data.totalCount !== undefined ? (
                  <KpiCard
                    hue="purple"
                    icon={Truck}
                    label={tk('deliveries')}
                    value={format.number(data.totalCount)}
                    change={change.totalCount}
                    previous={previous}
                  />
                ) : null}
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
                    footer={columns.map((column, index) =>
                      index === 0 ? (
                        t('common.total')
                      ) : column.key === 'quantity' ? (
                        format.quantity(data.totalQuantity)
                      ) : column.key === 'amount' ? (
                        <Money key="amount" value={data.totalAmount} />
                      ) : null,
                    )}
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
