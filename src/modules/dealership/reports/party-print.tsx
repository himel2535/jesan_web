'use client';

import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney, sumMoney } from '@/core/lib/money';
import { DocSection } from '@/core/ui/print-document';
import { useCustomer, useSupplier } from '../master-data/api';
import { useNameOf } from '../master-data/shared/display';
import type { SupplierLedgerPage } from '../master-data/types';
import { dateParam } from '../sales/shared';
import type { LedgerPage } from '../sales/types';
import { businessPath, useAllRows, usePeriodText } from '../statements/data';
import { linesOf, usePartyColumns, type PartyColumn } from './party-columns';
import { usePartyReport, type PartyKind, type PartyReport } from './party-data';
import { PrintTable, ReportSheet, SheetKpis, SheetState } from './print/sheet';
import { useBusinessDay } from './shared';

interface Props {
  slug: string;
  businessId: string;
}

/** One titled table of the report; a long one runs on to the next page, its head repeated. */
function Table<R extends object>({
  title,
  ...table
}: {
  title: string;
  rows: readonly R[];
  columns: readonly PartyColumn<R>[];
  rowKey: (row: R) => string;
  opening?: readonly ReactNode[];
  footer?: readonly ReactNode[];
}) {
  return (
    <DocSection title={title} long>
      <PrintTable label={title} {...table} />
    </DocSection>
  );
}

/** The report chosen on the reports page: who, and which dates, are in the URL. */
export function PartyReportPrint({ slug, businessId }: Props) {
  const params = useSearchParams();
  const kind: PartyKind = params.get('type') === 'supplier' ? 'supplier' : 'customer';
  const id = params.get('id') ?? '';
  const back = new URLSearchParams(params.toString());
  return (
    <PartyFullReport
      key={`${kind}-${id}`}
      slug={slug}
      businessId={businessId}
      kind={kind}
      id={id}
      backHref={`${businessPath(slug)}/reports/statements?${back.toString()}`}
      fromReports
    />
  );
}

/** The same report, printed from the customer's or supplier's own pages. */
export function OwnPartyReport({
  slug,
  businessId,
  kind,
  id,
}: Props & { kind: PartyKind; id: string }) {
  return (
    <PartyFullReport
      slug={slug}
      businessId={businessId}
      kind={kind}
      id={id}
      backHref={`${businessPath(slug)}/${kind}s/${encodeURIComponent(id)}`}
    />
  );
}

/** Everything on one customer or supplier, on the same sheet as every other report. */
function PartyFullReport({
  slug,
  businessId,
  kind,
  id,
  backHref,
  fromReports = false,
}: Props & { kind: PartyKind; id: string; backHref: string; fromReports?: boolean }) {
  const t = useTranslations('dealership.reports.party');
  const ts = useTranslations('dealership.statements');
  const tr = useTranslations('dealership.reports.print');
  const tk = useTranslations(
    kind === 'customer' ? 'dealership.sales.ledger' : 'dealership.purchases.ledger',
  );
  const format = useFormat();
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const periodText = usePeriodText();
  const params = useSearchParams();
  const columns = usePartyColumns(slug, businessId, kind);
  const from = dateParam(params, 'from');
  const to = dateParam(params, 'to');
  const query = usePartyReport(slug, businessId, kind, id, { from, to, all: 'true' });
  const ledger = useAllRows<
    (LedgerPage | SupplierLedgerPage) & {
      periodOpeningBalance?: string;
      periodClosingBalance?: string;
    }
  >(
    slug,
    businessId,
    kind === 'customer' ? 'ledger' : 'supplierLedger',
    `${kind}s/${encodeURIComponent(id)}/ledger`,
    { from, to },
  );
  const customer = useCustomer(slug, businessId, id, kind === 'customer');
  const supplier = useSupplier(slug, businessId, id, kind === 'supplier');
  const party = kind === 'customer' ? customer : supplier;

  if (!query.data || !ledger.data || !party.data) {
    return (
      <SheetState
        error={query.error ?? ledger.error ?? party.error}
        onRetry={() => void Promise.all([query.refetch(), ledger.refetch(), party.refetch()])}
      />
    );
  }
  const report: PartyReport = query.data;
  const record = party.data;
  const c = customer.data;
  const s = supplier.data;
  const title = t(`titles.${kind}`);
  const period = periodText(from, to);
  const balance = (value: string | undefined) =>
    value === undefined
      ? '—'
      : isNegativeMoney(value)
        ? `${format.money(absoluteMoney(value))} (${ts('advance')})`
        : format.money(value);
  const money = (value: string | undefined) => (value === undefined ? '—' : format.money(value));
  const collected = report.collections ?? report.payments;
  const orders = report.orders ? linesOf(report.orders.items) : undefined;
  const pending = report.pendingOrders
    ? linesOf(report.pendingOrders).filter((l) => Number(l.remainingQuantity) > 0)
    : undefined;
  const deliveries = report.deliveries ? linesOf(report.deliveries.items) : undefined;
  const purchases = report.purchases ? linesOf(report.purchases.items) : undefined;

  type Entry = (LedgerPage | SupplierLedgerPage)['items'][number] & { balanceAfter?: string };
  const entries = ledger.data.items as Entry[];
  const side = (negative: boolean) =>
    sumMoney(entries.filter((e) => isNegativeMoney(e.amount) === negative).map((e) => e.amount)) ??
    '0.00';
  const ledgerColumns: PartyColumn<Entry>[] = [
    { key: 'date', header: ts('date'), cell: (e) => day(e.entryDate) },
    { key: 'code', header: ts('number'), cell: (e) => e.source.code ?? '—' },
    {
      key: 'details',
      header: ts('details'),
      cell: (e) =>
        [tk(`kinds.${e.kind}` as Parameters<typeof tk>[0]), e.reason].filter(Boolean).join(' — '),
    },
    {
      key: 'add',
      header: ts(kind === 'customer' ? 'goodsGiven' : 'goodsTaken'),
      align: 'right',
      cell: (e) => (isNegativeMoney(e.amount) ? '' : format.money(e.amount)),
    },
    {
      key: 'less',
      header: ts(kind === 'customer' ? 'moneyReceived' : 'moneyPaid'),
      align: 'right',
      cell: (e) => (isNegativeMoney(e.amount) ? format.money(absoluteMoney(e.amount)) : ''),
    },
    {
      key: 'balance',
      header: ts('balance'),
      align: 'right',
      cell: (e) => (e.balanceAfter === undefined ? '' : balance(e.balanceAfter)),
    },
  ];
  const opening = ledger.data.periodOpeningBalance ?? record.openingBalance;
  const closing = ledger.data.periodClosingBalance ?? record.currentBalance;

  return (
    <ReportSheet
      wide
      title={title}
      period={period}
      party={{
        label: ts(kind),
        lines: [
          `${nameOf(record)} (${record.code})`,
          record.phone,
          [record.address, c?.area ? nameOf(c.area) : null].filter(Boolean).join(', '),
        ],
      }}
      facts={[
        {
          label: ts('creditLimit'),
          value: record.creditLimit ? format.money(record.creditLimit) : ts('noLimit'),
        },
      ]}
      backHref={backHref}
      backLabel={fromReports ? tr('back') : ts('back')}
      countersign={ts('partySignature')}
    >
      {/* These run over all time, whatever the period: the heading says so. */}
      <DocSection title={ts('allTime')}>
        <SheetKpis
          items={[
            { key: 'opening', label: ts('openingDue'), value: balance(record.openingBalance) },
            {
              key: 'goods',
              label: ts(`${kind}Goods`),
              value: money(c?.deliveredAmount ?? s?.purchasedAmount),
            },
            {
              key: 'paid',
              label: ts(`${kind}Paid`),
              value: money(c?.collectedAmount ?? s?.paidAmount),
            },
            { key: 'today', label: ts(`${kind}Today`), value: balance(record.currentBalance) },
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
      <Table
        title={t('ledger')}
        rows={entries}
        columns={ledgerColumns}
        rowKey={(e) => e.id}
        opening={[null, null, ts('openingBalance'), null, null, balance(opening)]}
        footer={[
          ts('total'),
          null,
          null,
          format.money(side(false)),
          format.money(absoluteMoney(side(true))),
          balance(closing),
        ]}
      />
    </ReportSheet>
  );
}
