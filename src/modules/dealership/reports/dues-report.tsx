'use client';

import { PiggyBank, Users, Wallet } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useDuesReport } from './api';
import { Money, useNameOf } from '../master-data/shared/display';
import { ReportPrintLink } from './print/sheet';
import type { DuesReportResponse } from './types';
import {
  KpiCard,
  KpiGrid,
  ReportEmpty,
  ReportPage,
  ReportResult,
  ReportTable,
  type ReportColumn,
} from './ui/report-ui';

type Row = DuesReportResponse['items'][number];

/** Active customers with a non-zero balance, newest-due-first aging (`report.view`). */
export function DuesReport({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.reports');
  const tc = useTranslations('dealership.common');
  const td = useTranslations('dealership.reports.dues');
  const tk = useTranslations('dealership.reports.kpi');
  const format = useFormat();
  const nameOf = useNameOf();
  const params = useSearchParams();
  const filters = { page: parsePageParam(params.get('page')) };
  const query = useDuesReport(slug, businessId, filters);

  const money = (key: string, header: string, value: (row: Row) => string): ReportColumn<Row> => ({
    key,
    header,
    align: 'right',
    cell: (row) => <Money value={value(row)} />,
  });
  const columns: ReportColumn<Row>[] = [
    { key: 'code', header: tc('code'), cell: (row) => row.code, rowHeader: true, mono: true },
    { key: 'name', header: tc('name'), cell: (row) => nameOf(row) },
    money('currentBalance', td('columns.currentBalance'), (row) => row.currentBalance),
    money('dueAmount', td('columns.dueAmount'), (row) => row.dueAmount),
    money('advanceAmount', td('columns.advanceAmount'), (row) => row.advanceAmount),
    money('d0To7', td('aging.d0To7'), (row) => row.aging.d0To7),
    money('d8To30', td('aging.d8To30'), (row) => row.aging.d8To30),
    money('d30Plus', td('aging.d30Plus'), (row) => row.aging.d30Plus),
  ];

  return (
    <ReportPage
      icon={Wallet}
      hue="pink"
      title={td('title')}
      subtitle={td('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportResult query={query} cards={3}>
        {(data) => (
          <>
            <KpiGrid>
              <KpiCard
                hue="pink"
                icon={Wallet}
                label={td('totalDue')}
                value={<Money value={data.totalDue} />}
                note={tk('asOfToday')}
                tone="danger"
              />
              <KpiCard
                hue="green"
                icon={PiggyBank}
                label={td('totalAdvance')}
                value={<Money value={data.totalAdvance} />}
                note={tk('asOfToday')}
              />
              <KpiCard
                hue="blue"
                icon={Users}
                label={tk('customers')}
                value={format.number(data.total)}
                note={tk('asOfToday')}
              />
            </KpiGrid>
            {data.items.length === 0 ? (
              <ReportEmpty />
            ) : (
              <>
                <ReportTable
                  columns={columns}
                  rows={data.items}
                  rowKey={(row) => row.id}
                  footer={[
                    t('common.total'),
                    null,
                    null,
                    <Money key="due" value={data.totalDue} />,
                    <Money key="advance" value={data.totalAdvance} />,
                    '',
                    '',
                    '',
                  ]}
                />
                <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
              </>
            )}
          </>
        )}
      </ReportResult>
    </ReportPage>
  );
}
