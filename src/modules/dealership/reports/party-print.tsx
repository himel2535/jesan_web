'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney } from '@/core/lib/money';
import { DocFacts, DocSection } from '@/core/ui/print-document';
import { useCustomer, useSupplier } from '../master-data/api';
import { useNameOf } from '../master-data/shared/display';
import { dateParam } from '../sales/shared';
import { linesOf, usePartyColumns, type PartyColumn } from './party-columns';
import { usePartyReport, type PartyKind, type PartyReport } from './party-data';
import { PrintTable, ReportSheet, SheetState } from './print/sheet';
import { usePeriodText } from '../statements/data';

interface Props {
  slug: string;
  businessId: string;
}

function Table<R extends object>({
  title,
  rows,
  columns,
  rowKey,
}: {
  title: string;
  rows: readonly R[];
  columns: readonly PartyColumn<R>[];
  rowKey: (row: R) => string;
}) {
  return (
    <DocSection title={title}>
      <PrintTable label={title} columns={columns} rows={rows} rowKey={rowKey} />
    </DocSection>
  );
}

/** The whole account of one customer or supplier on paper: every row of the period. */
export function PartyReportPrint({ slug, businessId }: Props) {
  const params = useSearchParams();
  const kind: PartyKind = params.get('type') === 'supplier' ? 'supplier' : 'customer';
  const id = params.get('id') ?? '';
  return <Sheet key={`${kind}-${id}`} slug={slug} businessId={businessId} kind={kind} id={id} />;
}

function Sheet({ slug, businessId, kind, id }: Props & { kind: PartyKind; id: string }) {
  const t = useTranslations('dealership.reports.party');
  const ts = useTranslations('dealership.statements');
  const format = useFormat();
  const nameOf = useNameOf();
  const periodText = usePeriodText();
  const params = useSearchParams();
  const columns = usePartyColumns(slug, businessId, kind);
  const from = dateParam(params, 'from');
  const to = dateParam(params, 'to');
  const query = usePartyReport(slug, businessId, kind, id, { from, to, all: 'true' });
  const customer = useCustomer(slug, businessId, id, kind === 'customer');
  const supplier = useSupplier(slug, businessId, id, kind === 'supplier');
  const party = kind === 'customer' ? customer : supplier;

  if (!query.data || !party.data) {
    return (
      <SheetState
        error={query.error ?? party.error}
        onRetry={() => void Promise.all([query.refetch(), party.refetch()])}
      />
    );
  }
  const report: PartyReport = query.data;
  const c = customer.data;
  const s = supplier.data;
  const balance = (value: string | undefined) =>
    value === undefined
      ? '—'
      : isNegativeMoney(value)
        ? `${format.money(absoluteMoney(value))} (${ts('advance')})`
        : format.money(value);
  const money = (value: string | undefined) => (value === undefined ? '—' : format.money(value));
  const record = party.data;
  const goods = c?.deliveredAmount ?? s?.purchasedAmount;
  const paid = c?.collectedAmount ?? s?.paidAmount;
  const collected = report.collections ?? report.payments;
  const orders = report.orders ? linesOf(report.orders.items) : undefined;
  const pending = report.pendingOrders
    ? linesOf(report.pendingOrders).filter((l) => Number(l.remainingQuantity) > 0)
    : undefined;
  const deliveries = report.deliveries ? linesOf(report.deliveries.items) : undefined;
  const purchases = report.purchases ? linesOf(report.purchases.items) : undefined;

  return (
    <ReportSheet
      title={t(`titles.${kind}`)}
      period={periodText(from, to)}
      facts={[
        { label: ts(kind), value: `${nameOf(record)} (${record.code})` },
        { label: t('phone'), value: record.phone ?? '—' },
        {
          label: t('address'),
          value: [record.address, c?.area].filter(Boolean).join(', ') || '—',
        },
      ]}
      wide
    >
      <DocSection title={ts('allTime')}>
        <DocFacts
          items={[
            { label: ts('openingDue'), value: balance(record.openingBalance) },
            { label: ts(`${kind}Goods`), value: money(goods) },
            { label: ts(`${kind}Paid`), value: money(paid) },
            { label: ts(`${kind}Today`), value: balance(record.currentBalance) },
            {
              label: ts('creditLimit'),
              value: record.creditLimit ? format.money(record.creditLimit) : ts('noLimit'),
            },
          ]}
        />
      </DocSection>
      <Table
        title={t('products')}
        rows={report.products}
        columns={columns.products(report.products)}
        rowKey={(row) => row.product.id}
      />
      {pending ? (
        <Table
          title={t('pending')}
          rows={pending}
          columns={columns.lines(pending, 'order')}
          rowKey={(row) => row.key}
        />
      ) : null}
      {orders ? (
        <Table
          title={t('orders')}
          rows={orders}
          columns={columns.lines(orders, 'order')}
          rowKey={(row) => row.key}
        />
      ) : null}
      {deliveries ? (
        <Table
          title={t('deliveries')}
          rows={deliveries}
          columns={columns.lines(deliveries, 'delivery')}
          rowKey={(row) => row.key}
        />
      ) : null}
      {purchases ? (
        <Table
          title={t('purchases')}
          rows={purchases}
          columns={columns.lines(purchases, 'purchase')}
          rowKey={(row) => row.key}
        />
      ) : null}
      {collected ? (
        <Table
          title={t(kind === 'customer' ? 'collections' : 'payments')}
          rows={collected.items}
          columns={columns.payments}
          rowKey={(row) => row.id}
        />
      ) : null}
    </ReportSheet>
  );
}
