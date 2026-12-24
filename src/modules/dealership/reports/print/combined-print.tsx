'use client';

import { useTranslations } from 'next-intl';
import { DocSection } from '@/core/ui/print-document';
import { useCombinedReport } from '../api';
import { useCombinedParts, type CombinedFigure, type CombinedSection } from '../combined-parts';
import { usePeriodLabel, useReportRange } from '../report-range';
import type { CombinedReportResponse } from '../types';
import { PrintTable, ReportSheet, SheetState, useChangeText, type PrintColumn } from './sheet';

/** The combined report on paper: the same figures and tables as the screen, in the invoice look. */
export function CombinedPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const range = useReportRange();
  const query = useCombinedReport(slug, businessId, { from: range.from, to: range.to });
  if (query.isPending || query.isError) {
    return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  }
  return <Sheet data={query.data} />;
}

function Sheet({ data }: { data: CombinedReportResponse }) {
  const tc = useTranslations('dealership.reports.combined');
  const tp = useTranslations('dealership.reports.print');
  const periodLabel = usePeriodLabel();
  const range = useReportRange();
  const parts = useCombinedParts(data);

  return (
    <ReportSheet
      wide
      title={tc('title')}
      period={periodLabel(range)}
      facts={[{ label: tp('groupBy'), value: tc(`detail.${data.detail}`) }]}
    >
      <FigureTable title={tc('sections.summary')} figures={parts.figures} />
      {parts.suppliers ? (
        <>
          <FigureTable title={tc('suppliers.title')} figures={parts.suppliers.figures} />
          {parts.suppliers.table.rows.length > 0 ? (
            <SectionTable section={parts.suppliers.table} />
          ) : null}
        </>
      ) : null}
      {parts.profit ? (
        <FigureTable
          title={tc('profit.title')}
          figures={parts.profit}
          note={parts.profitIncomplete ? tc('profit.incomplete') : undefined}
        />
      ) : null}
      {parts.bridge ? (
        <FigureTable title={tc('bridge.title')} figures={parts.bridge} note={tc('bridge.note')} />
      ) : null}
      {parts.cash ? <FigureTable title={tc('cash.title')} figures={parts.cash} /> : null}
      {parts.byMethod.length > 0 ? (
        <FigureTable title={tc('byMethod')} figures={parts.byMethod} />
      ) : null}
      {parts.byCategory.length > 0 ? (
        <FigureTable title={tc('byCategory')} figures={parts.byCategory} />
      ) : null}
      {parts.moves.length > 0 ? (
        <FigureTable title={tc('money.title')} figures={parts.moves} />
      ) : null}
      {parts.accounts.length > 0 ? (
        <FigureTable title={tc('money.accounts')} figures={parts.accounts} />
      ) : null}
      {parts.sections.map((section) => (
        <SectionTable key={section.key} section={section} />
      ))}
    </ReportSheet>
  );
}

function SectionTable({ section }: { section: CombinedSection<never> }) {
  return (
    <DocSection title={section.title} long>
      <PrintTable
        label={section.title}
        columns={section.columns}
        rows={section.rows}
        rowKey={section.rowKey}
        footer={section.footer.length ? section.footer : undefined}
        opening={section.opening}
      />
    </DocSection>
  );
}

function FigureTable({
  title,
  figures,
  note,
}: {
  title: string;
  figures: readonly CombinedFigure[];
  note?: string;
}) {
  const t = useTranslations('dealership.reports');
  const tc = useTranslations('dealership.reports.combined');
  const tk = useTranslations('dealership.reports.kpi');
  const changeText = useChangeText();
  // A "Details" column only where some figure has a line under it (the profit, reconciliation
  // and cash blocks carry their own working there; the method breakdown has none).
  const columns: PrintColumn<CombinedFigure>[] = [
    { key: 'label', header: title, cell: (figure) => figure.label },
    ...(figures.some((figure) => figure.note)
      ? [
          {
            key: 'note',
            header: tc('columns.details'),
            cell: (figure: CombinedFigure) => figure.note ?? '',
          },
        ]
      : []),
    { key: 'value', header: t('columns.amount'), align: 'right', cell: (figure) => figure.value },
    // "vs last period" only where the API compared something.
    ...(figures.some((figure) => figure.change !== undefined)
      ? [
          {
            key: 'change',
            header: tk('change'),
            align: 'right' as const,
            cell: (figure: CombinedFigure) => changeText(figure.change) ?? '—',
          },
        ]
      : []),
  ];
  return (
    <DocSection title={title}>
      <PrintTable label={title} columns={columns} rows={figures} rowKey={(figure) => figure.key} />
      {note ? <p className="text-xs text-doc-muted">{note}</p> : null}
    </DocSection>
  );
}
