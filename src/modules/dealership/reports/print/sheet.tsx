'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ApiError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session-context';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import {
  DocColumns,
  DocFacts,
  DocParty,
  DocSignatures,
  PrintDocument,
  type DocFact,
} from '@/core/ui/print-document';
import { PrintLink, useIssuerLines } from '../../sales/print/shared';
import { DetailSkeleton, LoadError } from '../../master-data/shared/states';

/** `/b/x/reports/sales/print?…` → `/b/x/reports/sales?…`: the report the sheet came from. */
export function useReportBackHref(): string {
  const pathname = usePathname();
  const params = useSearchParams();
  const base = pathname.replace(/\/print$/, '');
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

/** The "Print" button on a report page: the same report and period, as a printable sheet. */
export function ReportPrintLink() {
  const t = useTranslations('print');
  const tr = useTranslations('dealership.reports.print');
  const pathname = usePathname();
  const params = useSearchParams();
  const next = new URLSearchParams(params.toString());
  next.delete('page');
  const qs = next.toString();
  return (
    <div className="ml-auto self-end">
      <PrintLink
        href={`${pathname}/print${qs ? `?${qs}` : ''}`}
        label={t('print')}
        ariaLabel={tr('open')}
      />
    </div>
  );
}

/**
 * The printed report: the invoice's sheet (accent header, issuer, facts) with the report's period
 * under the title and three signature lines at the foot. `facts` are the report's own (grouping
 * and the like); when it was printed and by whom are added here.
 */
export function ReportSheet({
  title,
  period,
  facts = [],
  children,
}: {
  title: string;
  period?: string;
  facts?: readonly DocFact[];
  children: ReactNode;
}) {
  const t = useTranslations('dealership.reports.print');
  const format = useFormat();
  const issuer = useIssuerLines();
  const backHref = useReportBackHref();
  const me = useSession();

  return (
    <PrintDocument
      documentTitle={title}
      subtitle={period}
      backHref={backHref}
      backLabel={t('back')}
      closing={false}
    >
      <DocColumns
        left={<DocParty label={t('from')} lines={issuer} />}
        right={
          <DocFacts
            items={[
              ...(period ? [{ label: t('period'), value: period }] : []),
              ...facts,
              {
                label: t('printedOn'),
                value: format.date(new Date(), { dateStyle: 'medium', timeStyle: 'short' }),
              },
              { label: t('printedBy'), value: me.user.name },
            ]}
          />
        }
      />
      {children}
      <DocSignatures left={t('preparedBy')} middle={t('checkedBy')} right={t('approvedBy')} />
    </PrintDocument>
  );
}

export interface PrintColumn<R> {
  key: string;
  header: string;
  align?: 'right';
  cell: (row: R) => ReactNode;
}

const cell = 'px-3 py-2';

/**
 * A report's table on the sheet, in the invoice's look: accent heads (repeated on every printed
 * page), alternate rows tinted, and an optional totals row with one cell per column.
 */
export function PrintTable<R>({
  label,
  columns,
  rows,
  rowKey,
  footer,
}: {
  label: string;
  columns: readonly PrintColumn<R>[];
  rows: readonly R[];
  rowKey: (row: R) => string;
  footer?: readonly ReactNode[];
}) {
  const t = useTranslations('dealership.reports.print');
  if (rows.length === 0) {
    return <p className="border border-doc-border px-3 py-6 text-center text-sm">{t('empty')}</p>;
  }
  return (
    <table className="w-full border-collapse text-sm" aria-label={label}>
      <thead className="bg-doc-accent text-doc-accent-fg">
        <tr>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={cn(
                cell,
                'font-semibold',
                column.align === 'right' ? 'text-right' : 'text-left',
              )}
            >
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)} className="border-b border-doc-border even:bg-doc-row-alt">
            {columns.map((column) => (
              <td
                key={column.key}
                className={cn(cell, column.align === 'right' && 'text-right tabular-nums')}
              >
                {column.cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {footer ? (
        <tfoot>
          <tr className="border-t-2 border-doc-fg font-bold">
            {columns.map((column, index) => (
              <td
                key={column.key}
                className={cn(cell, column.align === 'right' && 'text-right tabular-nums')}
              >
                {footer[index]}
              </td>
            ))}
          </tr>
        </tfoot>
      ) : null}
    </table>
  );
}

/**
 * Loading and failure for a sheet: nothing is drawn until every part is in (a half-loaded sheet
 * must never reach the printer), and a window with more rows than one print holds says so with
 * the numbers, instead of printing part of it.
 */
export function SheetState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useTranslations('dealership.reports.print');
  const format = useFormat();
  const backHref = useReportBackHref();
  if (!error) return <DetailSkeleton />;
  if (error instanceof ApiError && error.code === 'REPORT_TOO_LARGE') {
    const details = error.body?.details as { limit?: unknown; total?: unknown } | undefined;
    const limit = typeof details?.limit === 'number' ? details.limit : null;
    const total = typeof details?.total === 'number' ? details.total : null;
    return (
      <div role="alert" className="space-y-3 rounded-card border border-border p-6 text-center">
        <p className="text-fg">
          {limit !== null && total !== null
            ? t('tooLarge', { total: format.number(total), limit: format.number(limit) })
            : t('tooLargePlain')}
        </p>
        <Link
          href={backHref}
          prefetch={false}
          className="inline-flex min-h-10 items-center rounded-lg px-1 text-sm font-medium text-fg underline"
        >
          {t('back')}
        </Link>
      </div>
    );
  }
  return <LoadError error={error} onRetry={onRetry} />;
}
