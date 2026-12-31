'use client';

import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney, sameMoney } from '@/core/lib/money';
import { DocSection } from '@/core/ui/print-document';
import { useBusinessDay } from '../capital/shared';
import { PrintTable, ReportSheet, SheetState, type PrintColumn } from '../reports/print/sheet';
import { useBalanceSheet, usePrintedTransactions } from './api';
import { useBalancePeriod, useBalanceSides } from './shared';
import type { StatementRow } from './statement';
import type { Transaction } from './types';

/**
 * The balance sheet on the business's own letterhead, like every other printed report. It takes
 * the page's period and comparison from the URL. The two sides and the totals come first, then
 * every record of the period: money in, money out, sales and purchases.
 */
export function BalanceSheetPrint({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.balanceSheet');
  const tr = useTranslations('dealership.reports.print');
  const ts = useTranslations('dealership.statements');
  const format = useFormat();
  const day = useBusinessDay();
  const sidesOf = useBalanceSides();
  const { period, compare } = useBalancePeriod();
  const sheet = useBalanceSheet(
    slug,
    businessId,
    period.to,
    compare ? period.compareDate : undefined,
  );
  const { from, to } = period;
  const lists = [
    usePrintedTransactions(slug, businessId, { list: 'in', from, to }),
    usePrintedTransactions(slug, businessId, { list: 'out', from, to }),
    usePrintedTransactions(slug, businessId, { list: 'sales', from, to }),
    usePrintedTransactions(slug, businessId, { list: 'purchases', from, to }),
  ];
  const queries = [sheet, ...lists];
  const records = lists.flatMap(({ list, data, complete }) =>
    data ? [{ list, data, complete, title: t(`records.lists.${list}`) }] : [],
  );

  if (!sheet.data || records.length < lists.length) {
    return (
      <SheetState
        error={queries.find((query) => query.error)?.error}
        onRetry={() => void Promise.all(queries.map((query) => query.refetch()))}
      />
    );
  }

  const { current, previous } = sheet.data;
  const { assets, liabilities } = sidesOf(sheet.data);
  const signed = (value: string) =>
    sameMoney(value, '0')
      ? '—'
      : `${isNegativeMoney(value) ? '−' : '+'}${format.money(absoluteMoney(value))}`;
  const optional = (value: string | undefined, show: (value: string) => string) =>
    value === undefined ? '' : show(value);
  const columns: PrintColumn<StatementRow>[] = [
    { key: 'account', header: t('table.account'), cell: (row) => row.label },
    {
      key: 'current',
      header: previous ? t('table.current') : t('table.amount'),
      align: 'right',
      cell: (row) => optional(row.current, format.money),
    },
    ...(previous
      ? [
          {
            key: 'previous',
            header: t('table.previous'),
            align: 'right' as const,
            cell: (row: StatementRow) => optional(row.previous, format.money),
          },
          {
            key: 'change',
            header: t('table.change'),
            align: 'right' as const,
            cell: (row: StatementRow) => optional(row.change, signed),
          },
        ]
      : []),
  ];
  const recordColumns: PrintColumn<Transaction>[] = [
    { key: 'date', header: t('records.date'), cell: (row) => day(row.date) },
    { key: 'type', header: t('records.type'), cell: (row) => t(`records.types.${row.type}`) },
    { key: 'party', header: t('records.party'), cell: (row) => row.party ?? '—' },
    { key: 'reference', header: t('records.reference'), cell: (row) => row.reference ?? '—' },
    {
      key: 'amount',
      header: t('records.amount'),
      align: 'right',
      cell: (row) => format.money(row.amount),
    },
  ];
  const range = !period.from
    ? day(period.to)
    : period.from === period.to
      ? day(period.to)
      : `${day(period.from)} – ${day(period.to)}`;

  return (
    <ReportSheet
      title={t('title')}
      period={range}
      facts={[
        { label: tr('asOf'), value: day(period.to) },
        ...(previous ? [{ label: t('table.previous'), value: day(previous.date) }] : []),
      ]}
      kpis={[
        { key: 'assets', label: t('tiles.assets'), value: format.money(current.assets.total) },
        {
          key: 'liabilities',
          label: t('tiles.liabilities'),
          value: format.money(current.liabilities.total),
        },
        { key: 'equity', label: t('tiles.equity'), value: format.money(current.equity.total) },
        { key: 'profit', label: t('tiles.profit'), value: format.money(current.equity.retained) },
      ]}
    >
      {[assets, liabilities].map((side) => (
        <DocSection key={side.title} title={side.title}>
          <PrintTable
            label={side.title}
            compact // both sides stay together on the first page
            columns={columns}
            rows={side.rows}
            rowKey={(row) => row.key}
            footer={columns.map((column) => column.cell(side.total))}
          />
        </DocSection>
      ))}
      <div className="space-y-1 text-xs text-doc-muted">
        <p className="font-semibold">
          {current.check.balanced
            ? t('balanced')
            : t('difference', { amount: format.money(current.check.difference) })}
        </p>
        {current.check.balanced ? null : <p>{t('differenceNote')}</p>}
        {assets.note ? <p>{assets.note}</p> : null}
      </div>
      <DocSection title={t('records.title')}>
        <PrintTable
          label={t('records.title')}
          columns={[
            {
              key: 'type',
              header: t('records.type'),
              cell: (row) => row.title,
            },
            {
              key: 'count',
              header: ts('rows'),
              align: 'right',
              cell: (row) => format.number(row.data.total),
            },
            {
              key: 'amount',
              header: t('records.amount'),
              align: 'right',
              cell: (row) => format.money(row.data.totalAmount),
            },
          ]}
          rows={records}
          rowKey={(row) => row.list}
        />
      </DocSection>
      {records.map(({ list, title, data, complete }) => (
        <DocSection key={list} title={title} long>
          {complete ? (
            <PrintTable
              label={title}
              compact
              columns={recordColumns}
              rows={data.items}
              rowKey={(row) => row.id}
              footer={[t('records.total'), null, null, null, format.money(data.totalAmount)]}
            />
          ) : (
            <p className="border border-doc-border px-3 py-4 text-center text-sm">
              {t('records.tooMany', { total: format.number(data.total) })}
            </p>
          )}
        </DocSection>
      ))}
    </ReportSheet>
  );
}
