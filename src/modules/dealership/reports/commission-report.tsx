'use client';

import { Handshake, ListChecks } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@/core/i18n/config';
import { useFormat } from '@/core/i18n/use-format';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useCommissionReport } from './api';
import { Money } from '../master-data/shared/display';
import { ReportPrintLink } from './print/sheet';
import { groupByParam, useBusinessDay, useSetFilters } from './shared';
import { monthName, ReportRangeFilter, useReportRange } from './report-range';
import {
  COMMISSION_REPORT_GROUP_BY,
  type CommissionReportGroupBy,
  type CommissionReportRow,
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

/** Commission received, one line each or by date or month (owner-only: `commission.view`). */
export function CommissionReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tm = useTranslations('dealership.reports.commission');
  const tk = useTranslations('dealership.reports.kpi');
  const day = useBusinessDay();
  const locale = useLocale() as Locale;
  const format = useFormat();
  const previousLabel = usePreviousLabel();
  const setFilters = useSetFilters();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    groupBy: groupByParam<CommissionReportGroupBy>(
      params,
      'groupBy',
      COMMISSION_REPORT_GROUP_BY,
      'transaction',
    ),
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useCommissionReport(slug, businessId, filters);

  return (
    <ReportPage
      icon={Handshake}
      hue="aqua"
      title={tm('title')}
      subtitle={tm('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        <GroupBySelect
          value={filters.groupBy}
          options={COMMISSION_REPORT_GROUP_BY}
          labelOf={(g) => tm(`groupBy.${g}`)}
          onChange={(groupBy) => setFilters({ groupBy })}
        />
        <ReportRangeFilter state={range} />
      </ReportToolbar>
      <ReportResult query={query} cards={2}>
        {(data) => {
          const lines = data.groupBy === 'transaction';
          const change = data.comparison?.change ?? {};
          const previous = previousLabel(data.comparison);
          const groupName = (key: string) =>
            data.groupBy === 'month' ? monthName(key.slice(0, 7), locale) : day(key);
          const columns: ReportColumn<CommissionReportRow>[] = [
            {
              key: 'group',
              header: lines ? t('columns.date') : tm('columns.group'),
              cell: (row) => (lines ? day(row.date ?? '') : groupName(row.key)),
              rowHeader: true,
            },
            lines
              ? { key: 'note', header: tm('columns.note'), cell: (row) => row.note ?? '—' }
              : {
                  key: 'count',
                  header: tm('columns.count'),
                  align: 'right',
                  cell: (row) => format.number(row.count),
                },
            {
              key: 'amount',
              header: tm('columns.amount'),
              align: 'right',
              cell: (row) => <Money value={row.amount} />,
            },
          ];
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
                  hue="aqua"
                  icon={Handshake}
                  label={tk('amount')}
                  value={<Money value={data.totalAmount} />}
                  change={change.totalAmount}
                  previous={previous}
                />
                {data.totalCount !== undefined ? (
                  <KpiCard
                    hue="indigo"
                    icon={ListChecks}
                    label={tk('receipts')}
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
                      null,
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
