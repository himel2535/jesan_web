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
import { defaultGroupBy, groupByParam, useBusinessDay, useSetFilters } from './shared';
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
} from './ui/report-ui';

/**
 * Active purchases, one line each or grouped by date, month, supplier or product (`report.view`
 * + `purchase.view`). The money column exists only when the API sends it (`product.cost.view`).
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
      defaultGroupBy<PurchasesReportGroupBy>(range.range, 'date'),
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
                  key: 'supplier',
                  header: t('columns.supplier'),
                  cell: (row) => (row.supplier ? nameOf(row.supplier) : '—'),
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
          if (showAmount) {
            columns.push({
              key: 'amount',
              header: tp('columns.amount'),
              align: 'right',
              cell: (row) => (row.amount === undefined ? '—' : <Money value={row.amount} />),
            });
          }
          const footer = [
            t('common.total'),
            ...(lines ? [null, null] : [format.number(data.totalCount)]),
            format.quantity(data.totalQuantity),
            ...(data.totalAmount !== undefined
              ? [<Money key="amount" value={data.totalAmount} />]
              : []),
          ];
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
              {data.items.length === 0 ? (
                <ReportEmpty />
              ) : (
                <>
                  <ReportTable
                    columns={columns}
                    rows={data.items}
                    rowKey={(row) => row.key}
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
