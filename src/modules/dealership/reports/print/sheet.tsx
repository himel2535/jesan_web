'use client';

import { FileText } from 'lucide-react';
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
    <PrintLink
      href={`${pathname}/print${qs ? `?${qs}` : ''}`}
      label={t('print')}
      ariaLabel={tr('open')}
    />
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
  kpis = [],
  wide = false,
  children,
}: {
  title: string;
  period?: string;
  facts?: readonly DocFact[];
  /** The main totals, boxed in a row above the table, each with its change. */
  kpis?: readonly SheetKpi[];
  /** Many columns: printed across the page (A4 landscape). */
  wide?: boolean;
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
      wide={wide}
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
      {kpis.length > 0 ? <SheetKpis items={kpis} /> : null}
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

/** Above this many columns a table goes compact (smaller type, tighter cells). */
export const COMPACT_COLUMNS = 6;

/**
 * A report's table on the sheet, in the invoice's look: accent heads (repeated on every printed
 * page), alternate rows tinted, and an optional totals row with one cell per column on a pastel
 * band. Amounts never wrap; names and notes may, so a wide table narrows instead of running off
 * the sheet. Past `COMPACT_COLUMNS` the type and cells shrink. On screen a table still wider than
 * the sheet scrolls; on paper it is never clipped.
 */
export function PrintTable<R>({
  label,
  columns,
  rows,
  rowKey,
  footer,
  opening,
  tone = 'accent',
}: {
  label: string;
  columns: readonly PrintColumn<R>[];
  rows: readonly R[];
  rowKey: (row: R) => string;
  footer?: readonly ReactNode[];
  /** The "Opening Balance" row (`openingCells`), one cell per column, above the rows. */
  opening?: readonly ReactNode[] | null;
  /** `soft`: a pale head and the same type and row height in every table, however wide. */
  tone?: 'accent' | 'soft';
}) {
  const t = useTranslations('dealership.reports.print');
  const soft = tone === 'soft';
  if (rows.length === 0 && !opening) {
    return soft ? (
      <p className="flex items-center justify-center gap-2 rounded-lg bg-doc-row-alt px-3 py-3 text-sm text-doc-muted">
        <FileText aria-hidden className="size-4" />
        {t('empty')}
      </p>
    ) : (
      <p className="border border-doc-border px-3 py-4 text-center text-sm">{t('empty')}</p>
    );
  }
  const compact = !soft && columns.length > COMPACT_COLUMNS;
  const cell = compact ? 'px-2 py-1.5' : soft ? 'px-3 py-2.5' : 'px-3 py-2';
  const align = (column: PrintColumn<R>) =>
    column.align === 'right' ? 'text-right tabular-nums whitespace-nowrap' : 'break-words';
  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table
        className={cn(
          'w-full border-collapse',
          compact ? 'text-xs' : soft ? 'text-[0.8125rem]' : 'text-sm',
        )}
        aria-label={label}
        data-compact={compact || undefined}
      >
        <thead
          className={soft ? 'bg-doc-total text-doc-accent' : 'bg-doc-accent text-doc-accent-fg'}
        >
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  cell,
                  'font-semibold',
                  column.align === 'right' ? 'text-right whitespace-nowrap' : 'text-left',
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {opening ? (
            <tr className="border-b border-doc-border font-medium italic">
              {columns.map((column, index) => (
                <td key={column.key} className={cn(cell, align(column))}>
                  {opening[index]}
                </td>
              ))}
            </tr>
          ) : null}
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className={cn('border-b border-doc-border', !soft && 'even:bg-doc-row-alt')}
            >
              {columns.map((column) => (
                <td key={column.key} className={cn(cell, align(column))}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer ? (
          <tfoot>
            <tr className="border-t-2 border-doc-accent bg-doc-total font-bold text-doc-accent">
              {columns.map((column, index) => (
                <td key={column.key} className={cn(cell, align(column))}>
                  {footer[index]}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}

/** One boxed total on a sheet: what it is, the figure, and its change against the window before. */
export interface SheetKpi {
  key: string;
  label: string;
  value: ReactNode;
  /** API percent with one decimal; `null`/absent prints no line. */
  change?: string | null;
  /** A rise is bad news (spending). */
  risingIsBad?: boolean;
}

/** "↑ 12.5% vs last period" as plain text for paper (no colour needed to read it). */
export function useChangeText() {
  const t = useTranslations('dealership.reports.kpi');
  const format = useFormat();
  return (change: string | null | undefined): string | null => {
    if (change === null || change === undefined) return null;
    if (/^-?0(\.0+)?$/.test(change)) return t('same');
    const down = change.startsWith('-');
    const percent = format.number(change.replace(/^-/, ''), {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    });
    return `${down ? '↓' : '↑'} ${t('vsLast', { change: percent })}`;
  };
}

/** The sheet's main totals in a row of boxes, so the page opens with the answer. */
export function SheetKpis({ items }: { items: readonly SheetKpi[] }) {
  const changeText = useChangeText();
  return (
    <dl
      className="my-4 grid break-inside-avoid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2"
      data-sheet-kpis
    >
      {items.map((item) => {
        const text = changeText(item.change);
        const bad = item.change?.startsWith('-') ? !item.risingIsBad : item.risingIsBad;
        return (
          <div
            key={item.key}
            className="rounded-md border border-l-4 border-doc-border border-l-doc-accent bg-doc-paper px-3 py-2"
          >
            <dt className="text-xs text-doc-muted">{item.label}</dt>
            <dd className="text-base font-bold text-doc-fg tabular-nums">{item.value}</dd>
            {text ? (
              <dd
                className={cn(
                  'text-xs font-medium',
                  bad && !/^-?0(\.0+)?$/.test(item.change ?? '')
                    ? 'text-doc-danger'
                    : 'text-doc-fg',
                )}
              >
                {text}
              </dd>
            ) : null}
          </div>
        );
      })}
    </dl>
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
