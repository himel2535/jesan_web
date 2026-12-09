'use client';

import { ListChecks, Receipt } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useMethodLabel } from '../expenses/shared';
import { useExpensesReport } from './api';
import { Money } from '../master-data/shared/display';
import { ReportPrintLink } from './print/sheet';
import { groupByParam, useBusinessDay, useSetFilters } from './shared';
import { ReportRangeFilter, useReportRange } from './report-range';
import {
  EXPENSES_REPORT_GROUP_BY,
  type ExpensesReportGroupBy,
  type ExpensesReportResponse,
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

type Row = ExpensesReportResponse['items'][number];

/**
 * Active expenses, one line each (paged) or by category or month (whole: the groups are few).
 * A single day opens one line per expense.
 */
export function ExpensesReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const te = useTranslations('dealership.reports.expenses');
  const tk = useTranslations('dealership.reports.kpi');
  const day = useBusinessDay();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const previousLabel = usePreviousLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam<ExpensesReportGroupBy>(
      params,
      'groupBy',
      EXPENSES_REPORT_GROUP_BY,
      'transaction',
    ),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useExpensesReport(slug, businessId, filters);

  return (
    <ReportPage
      icon={Receipt}
      hue="orange"
      title={te('title')}
      subtitle={te('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        <GroupBySelect
          value={filters.groupBy}
          options={EXPENSES_REPORT_GROUP_BY}
          labelOf={(g) => te(`groupBy.${g}`)}
          onChange={(groupBy) => setFilters({ groupBy })}
        />
        <ReportRangeFilter state={range} />
      </ReportToolbar>
      <ReportResult query={query} cards={2}>
        {(data) => {
          const lines = data.groupBy === 'transaction';
          const change = data.comparison?.change ?? {};
          const previous = previousLabel(data.comparison);
          const columns: ReportColumn<Row>[] = lines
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
                  key: 'category',
                  header: t('columns.category'),
                  cell: (row) => (
                    <>
                      {row.label}
                      {row.note ? (
                        <span className="mt-0.5 block text-xs text-[var(--dash-fg-muted)]">
                          {row.note}
                        </span>
                      ) : null}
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
                  header: te('columns.group'),
                  cell: (row) => row.label,
                  rowHeader: true,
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
          // The typed opening-balance months: one row, on the first page only.
          const opening =
            data.opening && filters.page === 1
              ? openingCells(columns, t('common.opening'), {
                  amount: <Money value={data.opening.amount} />,
                })
              : null;
          return (
            <>
              <KpiGrid>
                <KpiCard
                  hue="orange"
                  icon={Receipt}
                  label={tk('amount')}
                  value={<Money value={data.totalAmount} />}
                  change={change.totalAmount}
                  rising="bad"
                  previous={previous}
                />
                {data.totalCount !== undefined ? (
                  <KpiCard
                    hue="pink"
                    icon={ListChecks}
                    label={tk('expenses')}
                    value={format.number(data.totalCount)}
                    change={change.totalCount}
                    rising="bad"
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
                    footer={[
                      t('common.total'),
                      ...columns.slice(1, -1).map(() => null),
                      <Money key="amount" value={data.totalAmount} />,
                    ]}
                  />
                  {lines && data.total !== undefined ? (
                    <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
                  ) : null}
                </>
              )}
            </>
          );
        }}
      </ReportResult>
    </ReportPage>
  );
}
