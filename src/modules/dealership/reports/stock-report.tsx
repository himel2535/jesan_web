'use client';

import { Boxes } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { useStockReport } from './api';
import { useNameOf } from '../master-data/shared/display';
import { useUnitInfo } from '../sales/shared';
import { ReportPrintLink } from './print/sheet';
import type { StockReportRow } from './types';
import {
  KpiCard,
  KpiGrid,
  ReportEmpty,
  ReportPage,
  ReportResult,
  ReportTable,
  type ReportColumn,
} from './ui/report-ui';

/** Current stock of every active product (`report.view`). */
export function StockReport({ slug, businessId }: { slug: string; businessId: string }) {
  const tc = useTranslations('dealership.common');
  const ts = useTranslations('dealership.reports.stock');
  const tk = useTranslations('dealership.reports.kpi');
  const format = useFormat();
  const nameOf = useNameOf();
  const units = useUnitInfo(slug, businessId);
  const params = useSearchParams();
  const filters = { page: parsePageParam(params.get('page')) };
  const query = useStockReport(slug, businessId, filters);

  const columns: ReportColumn<StockReportRow>[] = [
    { key: 'code', header: tc('code'), cell: (row) => row.code, rowHeader: true, mono: true },
    { key: 'name', header: tc('name'), cell: (row) => nameOf(row) },
    { key: 'unit', header: ts('columns.unit'), cell: (row) => units.nameOf(row.unitKey) },
    {
      key: 'currentStock',
      header: ts('columns.currentStock'),
      align: 'right',
      cell: (row) => format.quantity(row.currentStock, units.decimalsOf(row.unitKey)),
    },
  ];

  return (
    <ReportPage
      icon={Boxes}
      hue="indigo"
      title={ts('title')}
      subtitle={ts('subtitle')}
      actions={<ReportPrintLink />}
    >
      <ReportResult query={query} cards={1}>
        {(data) => (
          <>
            <KpiGrid>
              <KpiCard
                hue="indigo"
                icon={Boxes}
                label={tk('products')}
                value={format.number(data.total)}
                note={`${tk('asOfToday')} · ${tk('perUnitNote')}`}
              />
            </KpiGrid>
            {data.items.length === 0 ? (
              <ReportEmpty />
            ) : (
              <>
                <ReportTable columns={columns} rows={data.items} rowKey={(row) => row.id} />
                <Pagination totalItems={data.total} pageSize={data.pageSize || PAGE_SIZE} />
              </>
            )}
          </>
        )}
      </ReportResult>
    </ReportPage>
  );
}
