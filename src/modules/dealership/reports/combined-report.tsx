'use client';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Card } from '@/core/ui/card';
import { cn } from '@/core/ui/cn';
import { LoadError } from '../master-data/shared/states';
import { useCombinedReport } from './api';
import { useCombinedParts, type CombinedFigure, type CombinedSection } from './combined-parts';
import { ReportPrintLink } from './print/sheet';
import { ReportRangeFilter, useReportRange } from './report-range';
import { ListSkeleton } from './skeletons';
import type { CombinedReportResponse } from './types';

/**
 * Sales, purchases, collections, expenses and commission of one period side by side
 * (`report.view`; each part only with its own permission, which the API decides). Up to a week
 * lists every record, up to three months one row a day, longer one row a month.
 */
export function CombinedReport({ slug, businessId }: { slug: string; businessId: string }) {
  const tc = useTranslations('dealership.reports.combined');
  const range = useReportRange();
  const query = useCombinedReport(slug, businessId, { from: range.from, to: range.to });

  return (
    <div className="space-y-6">
      <p className="text-sm text-fg-muted">{tc('description')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <ReportRangeFilter state={range} />
        <ReportPrintLink />
      </div>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div
          className={cn('space-y-6', query.isPlaceholderData && 'opacity-60')}
          aria-busy={query.isFetching}
        >
          <Body data={query.data} />
        </div>
      )}
    </div>
  );
}

function Body({ data }: { data: CombinedReportResponse }) {
  const tc = useTranslations('dealership.reports.combined');
  const parts = useCombinedParts(data);

  return (
    <>
      <p className="text-sm font-medium text-fg">{tc(`detail.${data.detail}`)}</p>
      <FigureGrid title={tc('sections.summary')} figures={parts.figures} />
      {parts.profit ? (
        <FigureGrid
          title={tc('profit.title')}
          figures={parts.profit}
          note={parts.profitIncomplete ? tc('profit.incomplete') : undefined}
        />
      ) : null}
      {parts.cash ? <FigureGrid title={tc('cash.title')} figures={parts.cash} /> : null}
      {parts.byMethod.length > 0 ? (
        <FigureGrid title={tc('byMethod')} figures={parts.byMethod} />
      ) : null}
      {parts.byCategory.length > 0 ? (
        <FigureGrid title={tc('byCategory')} figures={parts.byCategory} />
      ) : null}
      {parts.sections.map((section) => (
        <ScreenSection key={section.key} section={section} />
      ))}
    </>
  );
}

function FigureGrid({
  title,
  figures,
  note,
}: {
  title: string;
  figures: readonly CombinedFigure[];
  note?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h2 id={id} className="text-base font-semibold text-fg">
        {title}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {figures.map((figure) => (
          <Card key={figure.key} className="p-4">
            <p className="text-sm text-fg-muted">{figure.label}</p>
            <p className="mt-1 text-xl font-semibold text-fg tabular-nums">{figure.value}</p>
            {figure.note ? <p className="mt-1 text-xs text-fg-muted">{figure.note}</p> : null}
          </Card>
        ))}
      </div>
      {note ? <p className="text-sm text-warning">{note}</p> : null}
    </section>
  );
}

function ScreenSection({ section }: { section: CombinedSection<never> }) {
  const t = useTranslations('dealership.reports');
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h2 id={id} className="text-base font-semibold text-fg">
        {section.title}
      </h2>
      {section.rows.length === 0 ? (
        <p className="rounded-card border border-border bg-surface px-4 py-6 text-center text-sm text-fg-muted">
          {t('print.empty')}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-fg-muted">
              <tr>
                {section.columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={cn(
                      'px-4 py-3 font-medium whitespace-nowrap',
                      column.align === 'right' && 'text-right',
                    )}
                  >
                    {column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {section.rows.map((row) => (
                <tr key={section.rowKey(row)} className="border-b border-border last:border-0">
                  {section.columns.map((column) => (
                    <td
                      key={column.key}
                      className={cn(
                        'px-4 py-3',
                        column.align === 'right' && 'text-right tabular-nums',
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border font-semibold">
                {section.columns.map((column, index) => (
                  <td
                    key={column.key}
                    className={cn(
                      'px-4 py-3',
                      column.align === 'right' && 'text-right tabular-nums',
                    )}
                  >
                    {section.footer[index]}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
