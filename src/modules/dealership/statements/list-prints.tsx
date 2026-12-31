'use client';

import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import type { DocFact } from '@/core/ui/print-document';
import type { CapitalEntry, FundTransfer, MethodTransfer } from '../capital/types';
import type { CashBookDay, CashBookResponse, Expense } from '../expenses/types';
import { currentFiscalYearRange } from '../fiscal-period';
import { useNameOf } from '../master-data/shared/display';
import type { SalaryPayment } from '../payroll/types';
import type { PurchaseSummary } from '../purchases/types';
import { PrintTable, ReportSheet, SheetState, type PrintColumn } from '../reports/print/sheet';
import { useBusinessDay, useMethodLabel } from '../sales/shared';
import type { Collection, DeliverySummary } from '../sales/types';
import { Code } from './cells';
import { useAllRows, usePeriodText, useUrlFilters } from './data';

interface Sheet {
  slug: string;
  businessId: string;
}

type All<R, Extra = object> = { items: R[]; total: number } & Extra;

/** A list's printed sheet: nothing until every row is in, then the rows and their total. */
function ListSheet<T extends { items: { id?: string; date?: string }[] }>({
  title,
  query,
  filters,
  columns,
  footer,
  wide,
}: {
  title: string;
  query: { data?: T; error: unknown; refetch: () => unknown };
  filters: Record<string, string | undefined>;
  columns: PrintColumn<T['items'][number]>[];
  footer: (data: T) => readonly (readonly [key: string, value: string])[];
  wide?: boolean;
}) {
  const t = useTranslations('dealership.statements');
  const period = usePeriodText();
  const format = useFormat();
  if (!query.data) return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  const rows: T['items'][number][] = query.data.items;
  const facts: DocFact[] = [{ label: t('rows'), value: format.number(rows.length) }];
  const totals = new Map(footer(query.data));
  return (
    <ReportSheet
      title={title}
      period={period(filters.from, filters.to)}
      facts={facts}
      wide={wide}
      kpis={[]}
    >
      <PrintTable
        label={title}
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id ?? row.date ?? ''}
        footer={
          totals.size > 0
            ? columns.map((column, index) =>
                index === 0 ? t('total') : (totals.get(column.key) ?? null),
              )
            : undefined
        }
      />
      <p className="mt-2 text-xs text-doc-muted">{t('voidNote')}</p>
    </ReportSheet>
  );
}

/** `[column key, formatted total]` for each total the API sent (it hides what may not be seen). */
function useTotals() {
  const format = useFormat();
  return (pairs: readonly (readonly [string, string | undefined])[]) =>
    pairs
      .filter((pair): pair is [string, string] => pair[1] !== undefined)
      .map(([key, value]) => [key, format.money(value)] as const);
}

export function CollectionsPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const day = useBusinessDay();
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const totals = useTotals();
  const filters = useUrlFilters(['customerId', 'orderId', 'method', 'status', 'from', 'to']);
  const query = useAllRows<All<Collection, { totalAmount?: string }>>(
    slug,
    businessId,
    'collections',
    'collections',
    filters,
  );
  return (
    <ListSheet
      title={t('titles.collections')}
      query={query}
      filters={filters}
      footer={(data) => totals([['amount', data.totalAmount]])}
      columns={[
        { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
        { key: 'date', header: t('date'), cell: (r) => day(r.collectionDate) },
        { key: 'party', header: t('customer'), cell: (r) => nameOf(r.customer) },
        { key: 'method', header: t('method'), cell: (r) => methodLabel(r.method, r.account) },
        { key: 'reference', header: t('reference'), cell: (r) => r.reference ?? '' },
        { key: 'by', header: t('by'), cell: (r) => r.createdBy.name },
        {
          key: 'amount',
          header: t('amount'),
          align: 'right',
          cell: (r) => format.money(r.amount),
        },
      ]}
    />
  );
}

export function DeliveriesPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const day = useBusinessDay();
  const format = useFormat();
  const nameOf = useNameOf();
  const totals = useTotals();
  const filters = useUrlFilters(['orderId', 'customerId', 'status', 'from', 'to']);
  const query = useAllRows<All<DeliverySummary, { totalAmount?: string }>>(
    slug,
    businessId,
    'deliveries',
    'deliveries',
    filters,
  );
  return (
    <ListSheet
      title={t('titles.deliveries')}
      query={query}
      filters={filters}
      footer={(data) => totals([['amount', data.totalAmount]])}
      columns={[
        { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
        { key: 'date', header: t('date'), cell: (r) => day(r.deliveryDate) },
        { key: 'party', header: t('customer'), cell: (r) => nameOf(r.customer) },
        { key: 'order', header: t('order'), cell: (r) => r.order.code },
        {
          key: 'quantity',
          header: t('quantity'),
          align: 'right',
          cell: (r) => format.number(r.totalQuantity),
        },
        {
          key: 'amount',
          header: t('amount'),
          align: 'right',
          cell: (r) => (r.totalAmount === undefined ? '' : format.money(r.totalAmount)),
        },
      ]}
    />
  );
}

export function PurchasesPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const day = useBusinessDay();
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const totals = useTotals();
  const filters = useUrlFilters(['supplierId', 'productId', 'status', 'from', 'to']);
  const query = useAllRows<All<PurchaseSummary, { totalAmount?: string; paidAmount?: string }>>(
    slug,
    businessId,
    'purchases',
    'purchases',
    filters,
  );
  // Prices come only with `product.cost.view`; without it there is no money column at all.
  const priced = query.data?.totalAmount !== undefined;
  const money: PrintColumn<PurchaseSummary>[] = priced
    ? [
        {
          key: 'paid',
          header: t('paid'),
          align: 'right',
          cell: (r) => (r.paidAmount === undefined ? '' : format.money(r.paidAmount)),
        },
        {
          key: 'amount',
          header: t('amount'),
          align: 'right',
          cell: (r) => (r.totalAmount === undefined ? '' : format.money(r.totalAmount)),
        },
      ]
    : [];
  return (
    <ListSheet
      title={t('titles.purchases')}
      query={query}
      filters={filters}
      footer={(data) =>
        totals([
          ['paid', data.paidAmount],
          ['amount', data.totalAmount],
        ])
      }
      columns={[
        { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
        { key: 'date', header: t('date'), cell: (r) => day(r.purchaseDate) },
        { key: 'party', header: t('supplier'), cell: (r) => nameOf(r.supplier) },
        {
          key: 'method',
          header: t('method'),
          cell: (r) => methodLabel(r.paymentMethod, r.paymentAccount),
        },
        {
          key: 'quantity',
          header: t('quantity'),
          align: 'right',
          cell: (r) => format.number(r.totalQuantity),
        },
        ...money,
      ]}
    />
  );
}

export function ExpensesPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const day = useBusinessDay();
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const totals = useTotals();
  const filters = useUrlFilters(['categoryId', 'method', 'status', 'from', 'to']);
  const query = useAllRows<All<Expense, { totalAmount?: string }>>(
    slug,
    businessId,
    'expenses',
    'expenses',
    filters,
  );
  return (
    <ListSheet
      title={t('titles.expenses')}
      query={query}
      filters={filters}
      footer={(data) => totals([['amount', data.totalAmount]])}
      columns={[
        { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
        { key: 'date', header: t('date'), cell: (r) => day(r.expenseDate) },
        { key: 'category', header: t('category'), cell: (r) => nameOf(r.category) },
        { key: 'method', header: t('method'), cell: (r) => methodLabel(r.method, r.account) },
        { key: 'note', header: t('note'), cell: (r) => r.note ?? '' },
        { key: 'by', header: t('by'), cell: (r) => r.createdBy.name },
        {
          key: 'amount',
          header: t('amount'),
          align: 'right',
          cell: (r) => format.money(r.amount),
        },
      ]}
    />
  );
}

/** The month's salary sheet: who was paid, for which month, how, and how much. */
export function SalaryPaymentsPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const day = useBusinessDay();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const totals = useTotals();
  const filters = useUrlFilters(['employeeId', 'periodMonth', 'method', 'status', 'from', 'to']);
  const query = useAllRows<All<SalaryPayment, { totalAmount?: string }>>(
    slug,
    businessId,
    'salaryPayments',
    'salary-payments',
    filters,
  );
  return (
    <ListSheet
      title={t('titles.salaryPayments')}
      query={query}
      filters={filters}
      footer={(data) => totals([['amount', data.totalAmount]])}
      columns={[
        { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
        { key: 'date', header: t('date'), cell: (r) => day(r.paymentDate) },
        { key: 'employee', header: t('employee'), cell: (r) => r.employee.name },
        { key: 'periodMonth', header: t('periodMonth'), cell: (r) => r.periodMonth },
        { key: 'method', header: t('method'), cell: (r) => methodLabel(r.method, r.account) },
        { key: 'note', header: t('note'), cell: (r) => r.note ?? '' },
        { key: 'by', header: t('by'), cell: (r) => r.createdBy.name },
        {
          key: 'amount',
          header: t('amount'),
          align: 'right',
          cell: (r) => format.money(r.amount),
        },
      ]}
    />
  );
}

export function CapitalPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const tc = useTranslations('dealership.capital');
  const day = useBusinessDay();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const totals = useTotals();
  const filters = useUrlFilters(['kind', 'status', 'from', 'to']);
  const query = useAllRows<All<CapitalEntry, { totalInvested?: string; totalWithdrawn?: string }>>(
    slug,
    businessId,
    'capital',
    'capital',
    filters,
  );
  const column = (kind: CapitalEntry['kind']) => ({
    key: kind,
    header: tc(`entries.kinds.${kind}`),
    align: 'right' as const,
    cell: (r: CapitalEntry) => (r.kind === kind ? format.money(r.amount) : ''),
  });
  return (
    <ListSheet
      title={t('titles.capital')}
      query={query}
      filters={filters}
      footer={(data) =>
        totals([
          ['investment', data.totalInvested],
          ['withdrawal', data.totalWithdrawn],
        ])
      }
      columns={[
        { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
        { key: 'date', header: t('date'), cell: (r) => day(r.entryDate) },
        { key: 'party', header: t('investor'), cell: (r) => r.investor.name },
        { key: 'method', header: t('method'), cell: (r) => methodLabel(r.method, r.account) },
        { key: 'note', header: t('note'), cell: (r) => r.note ?? '' },
        column('investment'),
        column('withdrawal'),
      ]}
    />
  );
}

export function FundTransfersPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const tc = useTranslations('dealership.capital');
  const day = useBusinessDay();
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const totals = useTotals();
  const filters = useUrlFilters(['kind', 'side', 'status', 'from', 'to', 'counterpart']);
  const query = useAllRows<All<FundTransfer, { totalIn?: string; totalOut?: string }>>(
    slug,
    businessId,
    'fundTransfers',
    'fund-transfers',
    filters,
  );
  const column = (side: FundTransfer['side']) => ({
    key: side,
    header: tc(`transfers.sides.${side}`),
    align: 'right' as const,
    cell: (r: FundTransfer) => (r.side === side ? format.money(r.amount) : ''),
  });
  return (
    <ListSheet
      title={t('titles.fundTransfers')}
      query={query}
      filters={filters}
      footer={(data) =>
        totals([
          ['in', data.totalIn],
          ['out', data.totalOut],
        ])
      }
      columns={[
        { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
        { key: 'date', header: t('date'), cell: (r) => day(r.entryDate) },
        { key: 'party', header: t('business'), cell: (r) => nameOf(r.counterpart) },
        { key: 'kind', header: t('type'), cell: (r) => tc(`transfers.kinds.${r.kind}`) },
        { key: 'method', header: t('method'), cell: (r) => methodLabel(r.method, r.account) },
        column('in'),
        column('out'),
      ]}
    />
  );
}

export function MethodTransfersPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const day = useBusinessDay();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const totals = useTotals();
  const filters = useUrlFilters(['status', 'from', 'to']);
  const query = useAllRows<All<MethodTransfer, { totalAmount?: string }>>(
    slug,
    businessId,
    'methodTransfers',
    'method-transfers',
    filters,
  );
  return (
    <ListSheet
      title={t('titles.methodTransfers')}
      query={query}
      filters={filters}
      footer={(data) => totals([['amount', data.totalAmount]])}
      columns={[
        { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
        { key: 'date', header: t('date'), cell: (r) => day(r.entryDate) },
        {
          key: 'from',
          header: t('fromMethod'),
          cell: (r) => methodLabel(r.fromMethod, r.fromAccount),
        },
        { key: 'to', header: t('toMethod'), cell: (r) => methodLabel(r.toMethod, r.toAccount) },
        { key: 'by', header: t('by'), cell: (r) => r.createdBy.name },
        {
          key: 'amount',
          header: t('amount'),
          align: 'right',
          cell: (r) => format.money(r.amount),
        },
      ]}
    />
  );
}

export function CashBookPrint({ slug, businessId }: Sheet) {
  const t = useTranslations('dealership.statements');
  const tc = useTranslations('dealership.cashBook');
  const day = useBusinessDay();
  const format = useFormat();
  const url = useUrlFilters(['from', 'to']);
  // Like the screen: the current fiscal year unless the URL says otherwise.
  const year = currentFiscalYearRange();
  const filters = { from: url.from ?? year.from, to: url.to ?? year.to };
  const query = useAllRows<CashBookResponse>(slug, businessId, 'cashBook', 'cash-book', filters);
  const money = (key: Exclude<keyof CashBookDay, 'date'>, header: string) => ({
    key,
    header,
    align: 'right' as const,
    cell: (r: CashBookDay) => format.money(r[key]),
  });
  return (
    <ListSheet
      title={t('titles.cashBook')}
      query={{ ...query, data: query.data && { ...query.data, items: query.data.days } }}
      filters={filters}
      wide
      footer={(data) => [
        ['collections', format.money(data.totals.collections)],
        ['commission', format.money(data.totals.commission)],
        ['expenses', format.money(data.totals.expenses)],
        ['purchases', format.money(data.totals.purchases)],
        ['in', format.money(data.totals.in)],
        ['out', format.money(data.totals.out)],
        ['closing', format.money(data.closingBalance)],
      ]}
      columns={[
        { key: 'date', header: t('date'), cell: (r) => day(r.date) },
        money('opening', tc('opening')),
        money('collections', tc('collections')),
        money('commission', tc('commission')),
        money('otherIn', tc('otherIn')),
        money('in', tc('totalIn')),
        money('expenses', tc('expenses')),
        money('purchases', tc('purchases')),
        money('otherOut', tc('otherOut')),
        money('out', tc('totalOut')),
        money('closing', tc('closing')),
      ]}
    />
  );
}
