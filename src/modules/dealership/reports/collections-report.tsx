'use client';

import { HandCoins, ListChecks } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useCollectionsReport } from './api';
import { Money, useNameOf } from '../master-data/shared/display';
import { useMethodLabel } from '../sales/shared';
import { ReportPrintLink } from './print/sheet';
import { groupByParam, useBusinessDay, useSetFilters } from './shared';
import { ReportRangeFilter, useReportRange } from './report-range';
import {
  COLLECTIONS_GROUP_BY,
  type CollectionsGroupBy,
  type CollectionsReportResponse,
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

type Row = CollectionsReportResponse['items'][number];

/** Active collections, one line each or grouped by date or method (`report.view`). */
export function CollectionsReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tc = useTranslations('dealership.reports.collections');
  const tk = useTranslations('dealership.reports.kpi');
  const day = useBusinessDay();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const nameOf = useNameOf();
  const previousLabel = usePreviousLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam<CollectionsGroupBy>(
      params,
      'groupBy',
      COLLECTIONS_GROUP_BY,
      'transaction',
    ),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useCollectionsReport(slug, businessId, filters);

  return (
    <ReportPage
      icon={HandCoins}
      hue="purple"
      title={tc('title')}
      subtitle={tc('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        <GroupBySelect
          value={filters.groupBy}
          options={COLLECTIONS_GROUP_BY}
          labelOf={(g) => tc(`groupBy.${g}`)}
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
                  header: tc('columns.group'),
                  cell: (row) => (data.groupBy === 'date' ? day(row.key) : methodLabel(row.key)),
                  rowHeader: true,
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
                  hue="purple"
                  icon={HandCoins}
                  label={tk('amount')}
                  value={<Money value={data.totalAmount} />}
                  change={change.totalAmount}
                  previous={previous}
                />
                {data.totalCount !== undefined ? (
                  <KpiCard
                    hue="blue"
                    icon={ListChecks}
                    label={tk('collections')}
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
                    footer={[
                      t('common.total'),
                      ...columns.slice(1, -1).map(() => null),
                      <Money key="amount" value={data.totalAmount} />,
                    ]}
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
