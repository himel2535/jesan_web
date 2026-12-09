'use client';

import { ArrowLeftRight } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useStockMovementsReport } from './api';
import { useNameOf } from '../master-data/shared/display';
import { useUnitInfo } from '../sales/shared';
import { ReportPrintLink } from './print/sheet';
import { useKindLabel } from './shared';
import { ReportRangeFilter, useReportRange } from './report-range';
import type { StockMovementsResponse } from './types';
import {
  KpiCard,
  KpiGrid,
  ReportEmpty,
  ReportPage,
  ReportResult,
  ReportTable,
  ReportToolbar,
  type ReportColumn,
} from './ui/report-ui';

type Row = StockMovementsResponse['items'][number];

/** Net stock movement per product over a date range, with a breakdown by kind (`report.view`). */
export function StockMovementsReport({ slug, businessId }: { slug: string; businessId: string }) {
  const tc = useTranslations('dealership.common');
  const tm = useTranslations('dealership.reports.stockMovements');
  const tk = useTranslations('dealership.reports.kpi');
  const format = useFormat();
  const nameOf = useNameOf();
  const units = useUnitInfo(slug, businessId);
  const kindLabel = useKindLabel();
  const params = useSearchParams();
  const range = useReportRange();
  const filters = {
    from: range.from,
    to: range.to,
    page: parsePageParam(params.get('page')),
  };
  const query = useStockMovementsReport(slug, businessId, filters);

  const columns: ReportColumn<Row>[] = [
    { key: 'code', header: tc('code'), cell: (row) => row.code, rowHeader: true, mono: true },
    {
      key: 'name',
      header: tc('name'),
      cell: (row) => (
        <>
          {nameOf(row)}
          {row.byKind.length > 0 ? (
            <span className="mt-0.5 block text-xs text-[var(--dash-fg-muted)]">
              {row.byKind
                .map(
                  (k) =>
                    `${kindLabel(k.kind)}: ${format.quantity(k.quantity, units.decimalsOf(row.unitKey))}`,
                )
                .join(', ')}
            </span>
          ) : null}
        </>
      ),
    },
    { key: 'unit', header: tm('columns.unit'), cell: (row) => units.nameOf(row.unitKey) },
    {
      key: 'net',
      header: tm('columns.net'),
      align: 'right',
      cell: (row) => format.quantity(row.net, units.decimalsOf(row.unitKey)),
    },
  ];

  return (
    <ReportPage
      icon={ArrowLeftRight}
      hue="aqua"
      title={tm('title')}
      subtitle={tm('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        <ReportRangeFilter state={range} />
      </ReportToolbar>
      <ReportResult query={query} cards={1}>
        {(data) => (
          <>
            <KpiGrid>
              <KpiCard
                hue="aqua"
                icon={ArrowLeftRight}
                label={tk('productsMoved')}
                value={format.number(data.total)}
                note={tk('perUnitNote')}
              />
            </KpiGrid>
            {data.items.length === 0 ? (
              <ReportEmpty />
            ) : (
              <>
                <ReportTable columns={columns} rows={data.items} rowKey={(row) => row.productId} />
                <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
              </>
            )}
          </>
        )}
      </ReportResult>
    </ReportPage>
  );
}
