'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import type { Locale } from '@/core/i18n/config';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney } from '@/core/lib/money';
import { accountText } from '../bank-accounts/label';
import { useNameOf } from '../master-data/shared/display';
import { useMethodLabel } from '../sales/shared';
import { monthName } from './report-range';
import { useBusinessDay } from './shared';
import type { PrintColumn } from './print/sheet';
import { openingCells } from './ui/report-ui';
import type {
  CombinedMoneyRow,
  CombinedReportResponse,
  CombinedRow,
  CombinedSuppliers,
  CombinedTransactions,
} from './types';

/**
 * One figure of the summary: what it is, the amount, and a line under it; with its change against
 * the window before (API `change`) and the window's own series for a trend line, where it has them.
 */
export interface CombinedFigure {
  key: string;
  label: string;
  value: string;
  note?: string;
  change?: string | null;
  trend?: readonly (string | undefined)[];
  /** A rise is bad news (spending). */
  risingIsBad?: boolean;
  /** Below zero (a loss, money out beyond what came in). */
  negative?: boolean;
}

export interface CombinedSection<R> {
  key: string;
  title: string;
  columns: PrintColumn<R>[];
  rows: readonly R[];
  rowKey: (row: R) => string;
  footer: ReactNode[];
  /** The typed opening-balance months (API `openingRow`), as one row above the others. */
  opening?: ReactNode[] | null;
}

type AnySection = CombinedSection<never>;

/**
 * Everything the combined report shows, built once for the screen and the sheet: the summary
 * figures, the profit and cash blocks, the method and category breakdowns, and the tables. A
 * part the API left out (no permission) is simply not in the list — nothing is added up here.
 */
export function useCombinedParts(data: CombinedReportResponse) {
  const t = useTranslations('dealership.reports');
  const tc = useTranslations('dealership.reports.combined');
  const format = useFormat();
  const day = useBusinessDay();
  const locale = useLocale() as Locale;
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const tl = useTranslations('dealership.accounts.ledger');
  const totals = data.totals;
  const change = data.change ?? {};
  const records = (count: number) => tc('cards.records', { count });
  // The window's own series, oldest first (days, or months for a long window).
  const series = (key: keyof CombinedRow) => data.rows?.map((row) => row[key]);
  const below = (value: string) => value.trim().startsWith('-');

  const figures: CombinedFigure[] = [
    {
      key: 'sales',
      label: tc('cards.sales'),
      value: format.money(totals.salesAmount),
      note: `${records(totals.deliveryCount)} · ${tc('cards.salesQuantity')} ${format.quantity(totals.salesQuantity)}`,
      change: change.salesAmount,
      trend: series('salesAmount'),
    },
  ];
  if (totals.purchaseCount !== undefined) {
    figures.push({
      key: 'purchases',
      label: tc('cards.purchases'),
      value:
        totals.purchaseAmount !== undefined
          ? format.money(totals.purchaseAmount)
          : format.quantity(totals.purchaseQuantity ?? '0'),
      note:
        totals.purchaseAmount !== undefined
          ? `${records(totals.purchaseCount)} · ${tc('cards.purchaseQuantity')} ${format.quantity(totals.purchaseQuantity ?? '0')}`
          : records(totals.purchaseCount),
      change: totals.purchaseAmount !== undefined ? change.purchaseAmount : change.purchaseQuantity,
      trend: series(totals.purchaseAmount !== undefined ? 'purchaseAmount' : 'purchaseQuantity'),
    });
  }
  figures.push(
    {
      key: 'collections',
      label: tc('cards.collections'),
      value: format.money(totals.collectionAmount),
      note: records(totals.collectionCount),
      change: change.collectionAmount,
      trend: series('collectionAmount'),
    },
    {
      key: 'expenses',
      label: tc('cards.expenses'),
      value: format.money(totals.expenseAmount),
      note: records(totals.expenseCount),
      change: change.expenseAmount,
      trend: series('expenseAmount'),
      risingIsBad: true,
    },
  );
  if (totals.commissionAmount !== undefined) {
    figures.push({
      key: 'commission',
      label: tc('cards.commission'),
      value: format.money(totals.commissionAmount),
      note: records(totals.commissionCount ?? 0),
      change: change.commissionAmount,
      trend: series('commissionAmount'),
    });
  }
  if (totals.dueAtEnd !== undefined) {
    figures.push({
      key: 'due',
      label: tc('cards.due'),
      value: format.money(totals.dueAtEnd),
      negative: below(totals.dueAtEnd),
    });
  }
  // Kept apart from the due: one customer's advance never cancels another's due.
  if (totals.advanceAtEnd !== undefined) {
    figures.push({
      key: 'advance',
      label: tc('cards.advance'),
      value: format.money(totals.advanceAtEnd),
    });
  }

  // Profit, and beside it the net cash flow the Accounts page shows, so the owner never has to
  // guess which of two very different numbers is "the" result. Every figure carries its own
  // working underneath, cost of goods sold included: that is where the COGS tile went, so the
  // place it used to hold can be the cash figure the comparison needs.
  const money = totals.profit;
  const profit: CombinedFigure[] | null = money
    ? [
        {
          key: 'gross',
          label: tc('profit.gross'),
          value: format.money(money.grossProfit),
          note: tc('profit.grossNote', {
            sales: format.money(money.sales),
            cogs: format.money(money.cogs),
          }),
          negative: below(money.grossProfit),
        },
        {
          key: 'net',
          label: tc('profit.net'),
          value: format.money(money.netProfit),
          note: tc('profit.netNote', {
            gross: format.money(money.grossProfit),
            expenses: format.money(money.expenses),
            commission: format.money(money.commission),
          }),
          negative: below(money.netProfit),
        },
        {
          key: 'cashFlow',
          label: tc('profit.cashFlow'),
          value: format.money(money.cashFlowNet),
          note: tc('profit.cashFlowNote'),
          negative: below(money.cashFlowNet),
        },
      ]
    : null;
  // Why those last two differ, to the taka: the difference is three real things, not an error.
  const bridge: CombinedFigure[] | null = money
    ? [
        {
          key: 'net',
          label: tc('profit.net'),
          value: format.money(money.netProfit),
          negative: below(money.netProfit),
        },
        {
          key: 'creditSales',
          label: tc('bridge.creditSales'),
          value: format.money(money.bridge.creditSales),
          note: tc('bridge.creditSalesNote'),
          negative: below(money.bridge.creditSales),
        },
        {
          key: 'stockBuildUp',
          label: tc('bridge.stockBuildUp'),
          value: format.money(money.bridge.stockBuildUp),
          note: tc('bridge.stockBuildUpNote'),
          negative: below(money.bridge.stockBuildUp),
        },
        {
          key: 'manualNet',
          label: tc('bridge.manualNet'),
          value: format.money(money.bridge.manualNet),
          note: tc('bridge.manualNetNote'),
          negative: below(money.bridge.manualNet),
        },
        {
          key: 'financingNet',
          label: tc('bridge.financingNet'),
          value: format.money(money.bridge.financingNet),
          note: tc('bridge.financingNetNote'),
          negative: below(money.bridge.financingNet),
        },
        {
          key: 'cashFlow',
          label: tc('profit.cashFlow'),
          value: format.money(money.cashFlowNet),
          note: tc('bridge.cashFlowNote'),
          negative: below(money.cashFlowNet),
        },
      ]
    : null;
  const cash: CombinedFigure[] | null = totals.cash
    ? [
        {
          key: 'opening',
          label: tc('cash.opening'),
          value: format.money(totals.cash.opening),
          negative: below(totals.cash.opening),
        },
        {
          key: 'in',
          label: tc('cash.in'),
          value: format.money(totals.cash.in),
          note: tc('cash.inNote'),
        },
        {
          key: 'out',
          label: tc('cash.out'),
          value: format.money(totals.cash.out),
          note: tc('cash.outNote'),
        },
        {
          key: 'closing',
          label: tc('cash.closing'),
          value: format.money(totals.cash.closing),
          note: tc('cash.closingNote'),
          negative: below(totals.cash.closing),
        },
      ]
    : null;
  const byMethod: CombinedFigure[] = totals.collectionByMethod.map((m) => ({
    key: m.key,
    label: methodLabel(m.key),
    value: format.money(m.amount),
    note: records(m.count),
  }));
  const byCategory: CombinedFigure[] = totals.expenseByCategory.map((c) => ({
    key: c.key,
    label: c.label ?? c.key,
    value: format.money(c.amount),
    note: records(c.count),
  }));

  const moved = totals.money;
  const moneyKeys = [
    'capitalIn',
    'capitalOut',
    'loanTaken',
    'loanRepaid',
    'transferIn',
    'transferOut',
    'methodMoved',
    'supplierPaid',
  ] as const;
  const moves: CombinedFigure[] = moneyKeys.flatMap((key) => {
    const value = moved?.[key];
    return value === undefined
      ? []
      : [{ key, label: tc(`money.${key}`), value: format.money(value) }];
  });
  const accounts: CombinedFigure[] = (moved?.accounts ?? []).map(({ account, balance }) => ({
    key: account.id,
    label: accountText(account),
    value: format.money(balance),
    negative: below(balance),
  }));

  // Every supplier together, then one by one: what was owed at the start, bought, paid, still owed.
  const owed = data.suppliers;
  let suppliers: { figures: CombinedFigure[]; table: AnySection } | null = null;
  if (owed) {
    const sum = owed.totals;
    const balance = (value: string) =>
      isNegativeMoney(value)
        ? tc('suppliers.advanceOf', { amount: format.money(absoluteMoney(value)) })
        : format.money(value);
    // An advance is taken off the last row's balances, so the row says so.
    const hasAdvance = /[1-9]/.test(sum.advanceAtStart) || /[1-9]/.test(sum.advanceAtEnd);
    type Line = CombinedSuppliers['items'][number];
    const right = { align: 'right' as const };
    suppliers = {
      figures: [
        {
          key: 'supplierDue',
          label: tc('suppliers.due'),
          value: format.money(sum.dueAtEnd),
          note: tc('suppliers.dueNote', { count: sum.dueCount }),
        },
        {
          key: 'supplierPurchased',
          label: tc('suppliers.purchased'),
          value: format.money(sum.purchased),
          note: tc('suppliers.purchasedNote'),
        },
        {
          key: 'supplierPaid',
          label: tc('suppliers.paid'),
          value: format.money(sum.paid),
          note: tc('suppliers.paidNote', {
            atPurchase: format.money(sum.paidAtPurchase),
            later: format.money(sum.paidLater),
          }),
        },
        {
          key: 'supplierAdvance',
          label: tc('suppliers.advance'),
          value: format.money(sum.advanceAtEnd),
          note: tc('suppliers.advanceNote', { count: sum.advanceCount }),
        },
        {
          key: 'supplierOpening',
          label: tc('suppliers.opening'),
          value: format.money(sum.dueAtStart),
          note: tc('suppliers.openingNote', { advance: format.money(sum.advanceAtStart) }),
        },
      ],
      table: section<Line>({
        key: 'suppliers',
        title: tc('suppliers.bySupplier'),
        columns: [
          {
            key: 'supplier',
            header: t('columns.supplier'),
            cell: (row) => `${nameOf(row.supplier)} (${row.supplier.code})`,
          },
          {
            key: 'opening',
            header: tc('suppliers.columns.opening'),
            cell: (row) => balance(row.opening),
            ...right,
          },
          {
            key: 'purchased',
            header: tc('suppliers.columns.purchased'),
            cell: (row) => format.money(row.purchased),
            ...right,
          },
          {
            key: 'paid',
            header: tc('suppliers.columns.paid'),
            cell: (row) => format.money(row.paid),
            ...right,
          },
          {
            key: 'closing',
            header: tc('suppliers.columns.closing'),
            cell: (row) => balance(row.closing),
            ...right,
          },
        ],
        rows: owed.items,
        rowKey: (row) => row.supplier.id,
        footer: [
          hasAdvance ? tc('suppliers.netTotal') : t('common.total'),
          balance(sum.opening),
          format.money(sum.purchased),
          format.money(sum.paid),
          balance(sum.closing),
        ],
      }),
    };
  }

  const sections: AnySection[] = [];
  const openingRow = data.openingRow ?? null;
  const openingLabel = t('common.opening');
  // A short window lists every record instead; its day rows only feed the trend lines.
  if (data.rows && data.detail !== 'transaction') {
    const rows = data.rows;
    const first = rows[0];
    // With no row to look at, the totals carry the same gated keys.
    const has = (key: keyof CombinedRow) => (first !== undefined ? key in first : key in totals);
    const money = (key: keyof CombinedRow, header: string, total: string | undefined) => ({
      key,
      header,
      align: 'right' as const,
      cell: (row: CombinedRow) => format.money(row[key] ?? '0'),
      total: total === undefined ? null : format.money(total),
    });
    const quantity = (key: keyof CombinedRow, header: string, total: string | undefined) => ({
      key,
      header,
      align: 'right' as const,
      cell: (row: CombinedRow) => format.quantity(row[key] ?? '0'),
      total: total === undefined ? null : format.quantity(total),
    });
    const columns: (PrintColumn<CombinedRow> & { total: ReactNode })[] = [
      {
        key: 'key',
        header: data.detail === 'month' ? tc('columns.month') : tc('columns.day'),
        cell: (row) => (data.detail === 'month' ? monthName(row.key, locale) : day(row.key)),
        total: t('common.total'),
      },
      quantity('salesQuantity', tc('columns.salesQuantity'), totals.salesQuantity),
      money('salesAmount', tc('columns.salesAmount'), totals.salesAmount),
    ];
    if (has('purchaseQuantity')) {
      columns.push(
        quantity('purchaseQuantity', tc('columns.purchaseQuantity'), totals.purchaseQuantity),
      );
    }
    if (has('purchaseAmount')) {
      columns.push(money('purchaseAmount', tc('columns.purchaseAmount'), totals.purchaseAmount));
    }
    columns.push(
      money('collectionAmount', tc('columns.collectionAmount'), totals.collectionAmount),
      money('expenseAmount', tc('columns.expenseAmount'), totals.expenseAmount),
    );
    if (has('commissionAmount')) {
      columns.push(
        money('commissionAmount', tc('columns.commissionAmount'), totals.commissionAmount),
      );
    }
    sections.push(
      section<CombinedRow>({
        key: 'rows',
        title: data.detail === 'month' ? tc('sections.byMonth') : tc('sections.byDay'),
        columns,
        rows,
        rowKey: (row) => row.key,
        footer: columns.map((column) => column.total),
        opening: openingRow
          ? openingCells(
              columns,
              openingLabel,
              Object.fromEntries(columns.slice(1).map((c) => [c.key, c.cell(openingRow)])),
            )
          : null,
      }),
    );
  }

  const tx = data.transactions;
  if (tx) {
    type Delivery = CombinedTransactions['deliveries'][number];
    const deliveryColumns: PrintColumn<Delivery>[] = [
      { key: 'date', header: t('columns.date'), cell: (row) => day(row.date) },
      { key: 'code', header: t('columns.number'), cell: (row) => row.code },
      {
        key: 'customer',
        header: t('columns.customer'),
        cell: (row) => (row.customer ? nameOf(row.customer) : '—'),
      },
      {
        key: 'quantity',
        header: t('columns.quantity'),
        align: 'right',
        cell: (row) => format.quantity(row.quantity),
      },
      {
        key: 'amount',
        header: t('columns.amount'),
        align: 'right',
        cell: (row) => format.money(row.amount),
      },
    ];
    sections.push(
      section<Delivery>({
        key: 'deliveries',
        title: tc('sections.deliveries'),
        columns: deliveryColumns,
        rows: tx.deliveries,
        rowKey: (row) => row.id,
        footer: [
          t('common.total'),
          null,
          null,
          format.quantity(totals.salesQuantity),
          format.money(totals.salesAmount),
        ],
        opening: openingRow
          ? openingCells(deliveryColumns, openingLabel, {
              quantity: format.quantity(openingRow.salesQuantity),
              amount: format.money(openingRow.salesAmount),
            })
          : null,
      }),
    );

    if (tx.purchases) {
      type Purchase = NonNullable<CombinedTransactions['purchases']>[number];
      const showAmount = totals.purchaseAmount !== undefined;
      const purchaseColumns: PrintColumn<Purchase>[] = [
        { key: 'date', header: t('columns.date'), cell: (row) => day(row.date) },
        { key: 'code', header: t('columns.number'), cell: (row) => row.code },
        {
          key: 'supplier',
          header: t('columns.supplier'),
          cell: (row) => (row.supplier ? nameOf(row.supplier) : '—'),
        },
        {
          key: 'quantity',
          header: t('columns.quantity'),
          align: 'right',
          cell: (row) => format.quantity(row.quantity),
        },
      ];
      if (showAmount) {
        purchaseColumns.push({
          key: 'amount',
          header: t('columns.amount'),
          align: 'right',
          cell: (row) => (row.amount === undefined ? '—' : format.money(row.amount)),
        });
      }
      sections.push(
        section<Purchase>({
          key: 'purchases',
          title: tc('sections.purchases'),
          columns: purchaseColumns,
          rows: tx.purchases,
          rowKey: (row) => row.id,
          footer: [
            t('common.total'),
            null,
            null,
            format.quantity(totals.purchaseQuantity ?? '0'),
            ...(showAmount ? [format.money(totals.purchaseAmount ?? '0')] : []),
          ],
          opening: openingRow
            ? openingCells(purchaseColumns, openingLabel, {
                quantity: format.quantity(openingRow.purchaseQuantity ?? '0'),
                amount: showAmount ? format.money(openingRow.purchaseAmount ?? '0') : null,
              })
            : null,
        }),
      );
    }

    type Collection = CombinedTransactions['collections'][number];
    sections.push(
      section<Collection>({
        key: 'collections',
        title: tc('sections.collections'),
        columns: [
          { key: 'date', header: t('columns.date'), cell: (row) => day(row.date) },
          { key: 'code', header: t('columns.number'), cell: (row) => row.code },
          {
            key: 'customer',
            header: t('columns.customer'),
            cell: (row) => (row.customer ? nameOf(row.customer) : '—'),
          },
          { key: 'method', header: t('columns.method'), cell: (row) => methodLabel(row.method) },
          {
            key: 'amount',
            header: t('columns.amount'),
            align: 'right',
            cell: (row) => format.money(row.amount),
          },
        ],
        rows: tx.collections,
        rowKey: (row) => row.id,
        footer: [t('common.total'), null, null, null, format.money(totals.collectionAmount)],
        opening: openingRow
          ? [openingLabel, null, null, null, format.money(openingRow.collectionAmount)]
          : null,
      }),
    );

    type Expense = CombinedTransactions['expenses'][number];
    sections.push(
      section<Expense>({
        key: 'expenses',
        title: tc('sections.expenses'),
        columns: [
          { key: 'date', header: t('columns.date'), cell: (row) => day(row.date) },
          { key: 'code', header: t('columns.number'), cell: (row) => row.code },
          {
            key: 'category',
            header: t('columns.category'),
            cell: (row) => (row.note ? `${row.category} — ${row.note}` : row.category),
          },
          { key: 'method', header: t('columns.method'), cell: (row) => methodLabel(row.method) },
          {
            key: 'amount',
            header: t('columns.amount'),
            align: 'right',
            cell: (row) => format.money(row.amount),
          },
        ],
        rows: tx.expenses,
        rowKey: (row) => row.id,
        footer: [t('common.total'), null, null, null, format.money(totals.expenseAmount)],
        opening: openingRow
          ? [openingLabel, null, null, null, format.money(openingRow.expenseAmount)]
          : null,
      }),
    );

    if (tx.commissions) {
      type Commission = NonNullable<CombinedTransactions['commissions']>[number];
      sections.push(
        section<Commission>({
          key: 'commissions',
          title: tc('sections.commissions'),
          columns: [
            { key: 'date', header: t('columns.date'), cell: (row) => day(row.date) },
            { key: 'note', header: t('columns.note'), cell: (row) => row.note ?? '—' },
            {
              key: 'amount',
              header: t('columns.amount'),
              align: 'right',
              cell: (row) => format.money(row.amount),
            },
          ],
          rows: tx.commissions,
          rowKey: (row) => row.id,
          footer: [t('common.total'), null, format.money(totals.commissionAmount ?? '0')],
          opening: openingRow
            ? [openingLabel, null, format.money(openingRow.commissionAmount ?? '0')]
            : null,
        }),
      );
    }
  }

  if (data.transactions?.money?.length) {
    type Move = CombinedMoneyRow;
    const columns: PrintColumn<Move>[] = [
      { key: 'date', header: t('columns.date'), cell: (row) => day(row.date) },
      { key: 'type', header: tc('columns.details'), cell: (row) => tl(`types.${row.type}`) },
      {
        key: 'method',
        header: tc('money.method'),
        cell: (row) => (row.method ? methodLabel(row.method, row.account) : ''),
      },
      { key: 'note', header: tc('money.note'), cell: (row) => row.note ?? '' },
      {
        key: 'in',
        header: tc('money.in'),
        align: 'right',
        cell: (row) => (row.direction === 'in' ? format.money(row.amount) : ''),
      },
      {
        key: 'out',
        header: tc('money.out'),
        align: 'right',
        cell: (row) => (row.direction === 'out' ? format.money(row.amount) : ''),
      },
    ];
    sections.push(
      section<Move>({
        key: 'money',
        title: tc('money.title'),
        columns,
        rows: data.transactions.money,
        rowKey: (row) => row.id,
        footer: [],
      }),
    );
  }

  return {
    moves,
    accounts,
    suppliers,
    figures,
    profit,
    bridge,
    profitIncomplete: totals.profit ? !totals.profit.costComplete : false,
    cash,
    byMethod,
    byCategory,
    sections,
  };
}

/** Erases a section's row type so sections of different records sit in one list. */
function section<R>(value: CombinedSection<R>): AnySection {
  return value as unknown as AnySection;
}
