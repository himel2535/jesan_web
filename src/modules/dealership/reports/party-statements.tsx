'use client';

import {
  CreditCard,
  FileText,
  MapPin,
  Package,
  Phone,
  Printer,
  Scale,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, compareMoney, isNegativeMoney } from '@/core/lib/money';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { DetailSkeleton, ListSkeleton } from '@/core/ui/skeleton';
import { inputClass } from '@/core/ui/text-field';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { currentFiscalYearRange } from '../fiscal-period';
import { useCustomer, useSupplier, useSupplierLedger } from '../master-data/api';
import { Money, StatusBadge, useNameOf } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useCustomerLedger } from '../sales/api';
import { dateParam, useSetFilters } from '../sales/shared';
import { useDuesReport } from './api';
import { linesOf, usePartyColumns, type PartyColumn } from './party-columns';
import { usePartyReport, type PartyKind, type PartyReport, type Section } from './party-data';
import { PartyPicker } from './party-picker';
import { useBusinessDay } from './shared';
import { ReportPage, ReportTable, type ReportColumn } from './ui/report-ui';

type Kind = PartyKind;

interface Props {
  slug: string;
  businessId: string;
}

const CARD = 'rounded-card border border-border bg-surface';

/** Page parameters of the report's sections; a new party or period starts them at one. */
const PAGES = {
  op: undefined,
  dp: undefined,
  pp: undefined,
  mp: undefined,
  page: undefined,
} as const;

/**
 * Customer and supplier reports: choose a name in a dialog, and everything on it stands below
 * (dues, products, pending orders, rates, deliveries or purchases, money and the ledger), ready
 * to print. The choice and the period live in the URL.
 */
export function PartyStatements({ slug, businessId }: Props) {
  const t = useTranslations('dealership.reports.statements');
  const params = useSearchParams();
  const setFilters = useSetFilters();
  const canCustomer = useCan('customer.view');
  const canCustomerDue = useCan('customer.due.view');
  const canSupplier = useCan('supplier.view');
  const canSupplierDue = useCan('supplier.due.view');
  const kinds: Kind[] = [
    ...(canCustomer && canCustomerDue ? (['customer'] as const) : []),
    ...(canSupplier && canSupplierDue ? (['supplier'] as const) : []),
  ];
  const kind = kinds.find((k) => k === params.get('type')) ?? kinds[0];
  const id = params.get('id') ?? undefined;
  const [picking, setPicking] = useState<Kind>();

  return (
    <ReportPage icon={FileText} hue="blue" title={t('title')} subtitle={t('subtitle')}>
      {kind === undefined ? (
        <EmptyState icon={FileText} title={t('noAccess')} />
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                aria-haspopup="dialog"
                onClick={() => setPicking(k)}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold',
                  id && k === kind
                    ? 'bg-primary text-primary-fg'
                    : 'bg-surface text-fg hover:bg-surface-muted',
                )}
              >
                {k === 'customer' ? (
                  <Users aria-hidden className="size-4" />
                ) : (
                  <Truck aria-hidden className="size-4" />
                )}
                {t(`choose.${k}`)}
              </button>
            ))}
          </div>
          {picking ? (
            <PartyPicker
              slug={slug}
              businessId={businessId}
              kind={picking}
              selected={picking === kind ? id : undefined}
              onClose={() => setPicking(undefined)}
              onPick={(next) => {
                setPicking(undefined);
                setFilters({ type: picking, id: next, ...PAGES });
              }}
            />
          ) : null}
          {id ? (
            kind === 'customer' ? (
              <CustomerReport key={id} slug={slug} businessId={businessId} id={id} />
            ) : (
              <SupplierReport key={id} slug={slug} businessId={businessId} id={id} />
            )
          ) : (
            <Overview
              slug={slug}
              businessId={businessId}
              canCustomer={kinds.includes('customer')}
            />
          )}
        </>
      )}
    </ReportPage>
  );
}

/** Before a name is picked: what all customers owe together, and what to do next. */
function Overview({ slug, businessId, canCustomer }: Props & { canCustomer: boolean }) {
  const t = useTranslations('dealership.reports.statements');
  return (
    <>
      {canCustomer ? <DueTotals slug={slug} businessId={businessId} /> : null}
      <div className={cn(CARD, 'p-6')}>
        <EmptyState icon={FileText} title={t('nothingChosen')} description={t('chooseHint')} />
      </div>
    </>
  );
}

function DueTotals({ slug, businessId }: Props) {
  const t = useTranslations('dealership.reports.statements');
  const query = useDuesReport(slug, businessId, { page: 1 });
  if (!query.data) return null;
  return (
    <SummaryTileGrid className="sm:grid-cols-2">
      <SummaryTile
        hue="orange"
        icon={<Scale aria-hidden className="size-3.5" />}
        label={t('totalDue')}
        value={<Money value={query.data.totalDue} />}
      />
      <SummaryTile
        hue="green"
        icon={<Wallet aria-hidden className="size-3.5" />}
        label={t('totalAdvance')}
        value={<Money value={query.data.totalAdvance} />}
      />
    </SummaryTileGrid>
  );
}

interface Account {
  name: string;
  code: string;
  phone: string | null;
  place: string;
  active: boolean;
  opening: string;
  goods: string;
  paid: string;
  due: string;
  creditLimit: string | null;
  pending?: string;
}

/** The whole account of one party: who, what is owed now and how it got there, the limit. */
function AccountCard({
  kind,
  account,
  printHref,
  statementHref,
  ledgerHref,
}: {
  kind: Kind;
  account: Account;
  printHref: string;
  statementHref: string;
  ledgerHref: string;
}) {
  const t = useTranslations('dealership.reports.statements');
  const format = useFormat();
  const advance = isNegativeMoney(account.due);
  const over = account.creditLimit !== null && compareMoney(account.due, account.creditLimit) === 1;
  const shown = (value: string) =>
    isNegativeMoney(value)
      ? `${format.money(absoluteMoney(value))} (${t('advance')})`
      : format.money(value);
  const step = (label: string, value: string, sign?: string) => (
    <>
      {sign ? (
        <span aria-hidden className="text-lg font-semibold text-fg-muted">
          {sign}
        </span>
      ) : null}
      <span className="rounded-lg bg-surface-muted px-3 py-1.5">
        <span className="block text-xs text-fg-muted">{label}</span>
        <span className="block font-semibold tabular-nums">{value}</span>
      </span>
    </>
  );

  return (
    <>
      <section className={cn(CARD, 'p-4')} aria-label={account.name}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-fg">{account.name}</h2>
              <StatusBadge active={account.active} />
            </div>
            <p className="font-mono text-sm text-fg-muted">{account.code}</p>
            <p className="flex items-center gap-2 text-sm">
              <Phone aria-hidden className="size-4 text-fg-muted" />
              {account.phone ?? t('notGiven')}
            </p>
            <p className="flex items-center gap-2 text-sm">
              <MapPin aria-hidden className="size-4 text-fg-muted" />
              {account.place || t('notGiven')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-fg-muted">
              {advance ? t(`${kind}Advance`) : t(`${kind}DueNow`)}
            </p>
            <p
              className={cn(
                'text-3xl font-bold tabular-nums',
                advance ? 'text-success' : 'text-danger',
              )}
            >
              {format.money(advance ? absoluteMoney(account.due) : account.due)}
            </p>
            {over ? <p className="mt-1 text-sm font-medium text-danger">{t('overLimit')}</p> : null}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {step(t('openingDue'), shown(account.opening))}
          {step(t(`${kind}Goods`), format.money(account.goods), '+')}
          {step(t(`${kind}Paid`), format.money(account.paid), '−')}
          {step(t(`${kind}DueNow`), shown(account.due), '=')}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <Link
            href={printHref}
            prefetch={false}
            className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-primary px-5 text-base font-semibold text-primary-fg shadow-sm"
          >
            <Printer aria-hidden className="size-5" />
            {t('printAll')}
          </Link>
          <Link
            href={statementHref}
            prefetch={false}
            className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-border bg-surface px-5 text-base font-semibold text-fg hover:bg-surface-muted"
          >
            <FileText aria-hidden className="size-5" />
            {t('print')}
          </Link>
          <Link
            href={ledgerHref}
            prefetch={false}
            className="inline-flex min-h-10 items-center text-sm font-medium text-fg underline"
          >
            {t('open')}
          </Link>
        </div>
      </section>
      <SummaryTileGrid className={account.pending !== undefined ? 'sm:grid-cols-2' : undefined}>
        <SummaryTile
          hue="blue"
          icon={<CreditCard aria-hidden className="size-3.5" />}
          label={t('creditLimit')}
          value={
            account.creditLimit === null ? t('noLimit') : <Money value={account.creditLimit} />
          }
        />
        {account.pending !== undefined ? (
          <SummaryTile
            hue="orange"
            icon={<Package aria-hidden className="size-3.5" />}
            label={t('pending')}
            value={format.quantity(account.pending)}
          />
        ) : null}
      </SummaryTileGrid>
    </>
  );
}

function usePeriod() {
  const params = useSearchParams();
  return {
    from: dateParam(params, 'from'),
    to: dateParam(params, 'to'),
    page: parsePageParam(params.get('page')),
  };
}

const queryOf = (from?: string, to?: string) => {
  const range = new URLSearchParams();
  if (from) range.set('from', from);
  if (to) range.set('to', to);
  return range.size ? `?${range.toString()}` : '';
};

const reportPrint = (slug: string, kind: Kind, id: string, from?: string, to?: string) => {
  const query = new URLSearchParams({ type: kind, id });
  if (from) query.set('from', from);
  if (to) query.set('to', to);
  return `/b/${encodeURIComponent(slug)}/reports/statements/print?${query.toString()}`;
};

/** Which dates the lines below and the printed statement cover. */
function PeriodFilter() {
  const t = useTranslations('dealership.reports.statements');
  const id = useId();
  const setFilters = useSetFilters();
  const { from, to } = usePeriod();
  const today = businessToday();
  const presets = [
    { key: 'all', from: undefined, to: undefined },
    { key: 'month', from: `${today.slice(0, 7)}-01`, to: today },
    { key: 'year', ...currentFiscalYearRange(today) },
  ] as const;
  const date = (key: 'from' | 'to', value: string | undefined) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="mb-1 block text-xs font-medium text-fg-muted">
        {t(key)}
      </label>
      <input
        id={`${id}-${key}`}
        type="date"
        value={value ?? ''}
        onChange={(e) => setFilters({ [key]: e.target.value || undefined, ...PAGES })}
        className={inputClass}
      />
    </div>
  );
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-wrap gap-1">
        {presets.map((preset) => {
          const on = preset.from === from && preset.to === to;
          return (
            <button
              key={preset.key}
              type="button"
              aria-pressed={on}
              onClick={() => setFilters({ from: preset.from, to: preset.to, ...PAGES })}
              className={cn(
                'min-h-10 rounded-lg border border-border px-3 text-sm font-medium',
                on ? 'bg-primary text-primary-fg' : 'bg-surface text-fg hover:bg-surface-muted',
              )}
            >
              {t(`periods.${preset.key}`)}
            </button>
          );
        })}
      </div>
      {date('from', from)}
      {date('to', to)}
    </div>
  );
}

interface Line {
  id: string;
  entryDate: string;
  amount: string;
  code: string | null;
  kind: string;
  by: string;
}

/** The party's money and goods lines in the period, newest first, ten a page. */
function Lines({
  kind,
  query,
}: {
  kind: Kind;
  query: {
    data?: { lines: Line[]; total: number; pageSize: number };
    error: unknown;
    isError: boolean;
    refetch: () => unknown;
  };
}) {
  const t = useTranslations('dealership.reports.statements');
  const format = useFormat();
  const day = useBusinessDay();
  const columns: ReportColumn<Line>[] = [
    { key: 'date', header: t('date'), rowHeader: true, cell: (r) => day(r.entryDate) },
    { key: 'kind', header: t('details'), cell: (r) => r.kind },
    { key: 'code', header: t('number'), cell: (r) => r.code ?? '—' },
    {
      key: 'goods',
      header: t(`${kind}Goods`),
      align: 'right',
      cell: (r) => (isNegativeMoney(r.amount) ? '' : format.money(r.amount)),
    },
    {
      key: 'paid',
      header: t(`${kind}Paid`),
      align: 'right',
      cell: (r) => (isNegativeMoney(r.amount) ? format.money(absoluteMoney(r.amount)) : ''),
    },
    { key: 'by', header: t('by'), cell: (r) => r.by },
  ];
  return (
    <section className="space-y-3" aria-label={t('lines')}>
      <h2 className="text-base font-semibold text-fg">{t('lines')}</h2>
      {query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <ListSkeleton />
      ) : query.data.lines.length === 0 ? (
        <p className={cn(CARD, 'p-4 text-sm text-fg-muted')}>{t('noLines')}</p>
      ) : (
        <>
          <ReportTable columns={columns} rows={query.data.lines} rowKey={(r) => r.id} />
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </section>
  );
}

function Loading({
  query,
  children,
}: {
  query: { isError: boolean; error: unknown; refetch: () => unknown };
  children: ReactNode;
}) {
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return children;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3" aria-label={title}>
      <h2 className="text-base font-semibold text-fg">{title}</h2>
      {children}
    </section>
  );
}

function Rows<R extends object>({
  title,
  empty,
  rows,
  columns,
  rowKey,
  section,
  param,
}: {
  title: string;
  empty: string;
  rows: readonly R[];
  columns: readonly PartyColumn<R>[];
  rowKey: (row: R) => string;
  /** Server paging of the documents the rows come from. */
  section?: Section<unknown>;
  param?: string;
}) {
  const table: ReportColumn<R>[] = columns.map((column, index) => ({
    ...column,
    rowHeader: index === 0,
  }));
  return (
    <Block title={title}>
      {rows.length === 0 ? (
        <p className={cn(CARD, 'p-4 text-sm text-fg-muted')}>{empty}</p>
      ) : (
        <ReportTable columns={table} rows={rows} rowKey={rowKey} />
      )}
      {section && section.total > section.pageSize ? (
        <Pagination totalItems={section.total} pageSize={section.pageSize} param={param} />
      ) : null}
    </Block>
  );
}

/** Totals of the period, then products, pending orders, every line with its rate, and money. */
function Details({ slug, businessId, kind, id }: Props & { kind: Kind; id: string }) {
  const t = useTranslations('dealership.reports.party');
  const format = useFormat();
  const params = useSearchParams();
  const columns = usePartyColumns(slug, businessId, kind);
  const { from, to } = usePeriod();
  const query = usePartyReport(slug, businessId, kind, id, {
    from,
    to,
    orderPage: parsePageParam(params.get('op')),
    deliveryPage: parsePageParam(params.get('dp')),
    purchasePage: parsePageParam(params.get('pp')),
    moneyPage: parsePageParam(params.get('mp')),
  });
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <ListSkeleton />;
  const report: PartyReport = query.data;
  const { totals, orders, deliveries, purchases } = report;
  const money = report.collections ?? report.payments;
  const tile = (
    key: 'ordered' | 'delivered' | 'collected' | 'purchased' | 'paidAtPurchase' | 'paid',
    hue: 'blue' | 'green' | 'purple',
    icon: ReactNode,
    value: string,
    count: number,
  ) => (
    <SummaryTile
      hue={hue}
      icon={icon}
      label={t(`totals.${key}`)}
      value={<Money value={value} />}
      note={t('count', { count: format.number(count) })}
    />
  );
  const pending = report.pendingOrders
    ? linesOf(report.pendingOrders).filter((l) => Number(l.remainingQuantity) > 0)
    : undefined;
  return (
    <div className={cn('space-y-5', query.isPlaceholderData && 'opacity-60')}>
      <SummaryTileGrid className="sm:grid-cols-3">
        {totals.orderedAmount !== undefined
          ? tile(
              'ordered',
              'blue',
              <ShoppingCart aria-hidden className="size-3.5" />,
              totals.orderedAmount,
              totals.orders ?? 0,
            )
          : null}
        {totals.deliveredAmount !== undefined
          ? tile(
              'delivered',
              'green',
              <Truck aria-hidden className="size-3.5" />,
              totals.deliveredAmount,
              totals.deliveries ?? 0,
            )
          : null}
        {totals.collectedAmount !== undefined
          ? tile(
              'collected',
              'purple',
              <Wallet aria-hidden className="size-3.5" />,
              totals.collectedAmount,
              totals.collections ?? 0,
            )
          : null}
        {totals.purchasedAmount !== undefined
          ? tile(
              'purchased',
              'blue',
              <ShoppingCart aria-hidden className="size-3.5" />,
              totals.purchasedAmount,
              totals.purchases ?? 0,
            )
          : null}
        {totals.paidAtPurchase !== undefined
          ? tile(
              'paidAtPurchase',
              'green',
              <Wallet aria-hidden className="size-3.5" />,
              totals.paidAtPurchase,
              totals.purchases ?? 0,
            )
          : null}
        {totals.paymentAmount !== undefined
          ? tile(
              'paid',
              'purple',
              <Wallet aria-hidden className="size-3.5" />,
              totals.paymentAmount,
              totals.payments ?? 0,
            )
          : null}
      </SummaryTileGrid>
      <Rows
        title={t('products')}
        empty={t('noProducts')}
        rows={report.products}
        columns={columns.products(report.products)}
        rowKey={(row) => row.product.id}
      />
      {pending ? (
        <Rows
          title={t('pending')}
          empty={t('noPending')}
          rows={pending}
          columns={columns.lines(pending, 'order')}
          rowKey={(row) => row.key}
        />
      ) : null}
      {orders ? (
        <Rows
          title={t('orders')}
          empty={t('noOrders')}
          rows={linesOf(orders.items)}
          columns={columns.lines(linesOf(orders.items), 'order')}
          rowKey={(row) => row.key}
          section={orders}
          param="op"
        />
      ) : null}
      {deliveries ? (
        <Rows
          title={t('deliveries')}
          empty={t('noDeliveries')}
          rows={linesOf(deliveries.items)}
          columns={columns.lines(linesOf(deliveries.items), 'delivery')}
          rowKey={(row) => row.key}
          section={deliveries}
          param="dp"
        />
      ) : null}
      {purchases ? (
        <Rows
          title={t('purchases')}
          empty={t('noPurchases')}
          rows={linesOf(purchases.items)}
          columns={columns.lines(linesOf(purchases.items), 'purchase')}
          rowKey={(row) => row.key}
          section={purchases}
          param="pp"
        />
      ) : null}
      {money ? (
        <Rows
          title={t(kind === 'customer' ? 'collections' : 'payments')}
          empty={t('noMoney')}
          rows={money.items}
          columns={columns.payments}
          rowKey={(row) => row.id}
          section={money}
          param="mp"
        />
      ) : null}
    </div>
  );
}

function CustomerReport({ slug, businessId, id }: Props & { id: string }) {
  const tk = useTranslations('dealership.sales.ledger.kinds');
  const nameOf = useNameOf();
  const period = usePeriod();
  const record = useCustomer(slug, businessId, id);
  const ledger = useCustomerLedger(slug, businessId, id, period);
  const c = record.data;
  const base = `/b/${encodeURIComponent(slug)}/customers/${encodeURIComponent(id)}/ledger`;
  return (
    <Loading query={record}>
      {!c ? (
        <DetailSkeleton lines={4} />
      ) : (
        <>
          <AccountCard
            kind="customer"
            account={{
              name: nameOf(c),
              code: c.code,
              phone: c.phone,
              place: [c.address, c.area].filter(Boolean).join(', '),
              active: c.isActive,
              opening: c.openingBalance ?? '0',
              goods: c.deliveredAmount ?? '0',
              paid: c.collectedAmount ?? '0',
              due: c.currentBalance ?? '0',
              creditLimit: c.creditLimit ?? null,
              pending: c.pendingDeliveryQuantity,
            }}
            printHref={reportPrint(slug, 'customer', id, period.from, period.to)}
            statementHref={`${base}/print${queryOf(period.from, period.to)}`}
            ledgerHref={base}
          />
          <PeriodFilter />
          <Details slug={slug} businessId={businessId} kind="customer" id={id} />
          <Lines
            kind="customer"
            query={{
              ...ledger,
              data: ledger.data && {
                total: ledger.data.total,
                pageSize: ledger.data.pageSize,
                lines: ledger.data.items.map((e) => ({
                  id: e.id,
                  entryDate: e.entryDate,
                  amount: e.amount,
                  code: e.source.code,
                  kind: tk(e.kind),
                  by: e.createdBy.name,
                })),
              },
            }}
          />
        </>
      )}
    </Loading>
  );
}

function SupplierReport({ slug, businessId, id }: Props & { id: string }) {
  const tk = useTranslations('dealership.purchases.ledger.kinds');
  const nameOf = useNameOf();
  const period = usePeriod();
  const record = useSupplier(slug, businessId, id);
  const ledger = useSupplierLedger(slug, businessId, id, period);
  const s = record.data;
  const base = `/b/${encodeURIComponent(slug)}/suppliers/${encodeURIComponent(id)}/ledger`;
  return (
    <Loading query={record}>
      {!s ? (
        <DetailSkeleton lines={4} />
      ) : (
        <>
          <AccountCard
            kind="supplier"
            account={{
              name: nameOf(s),
              code: s.code,
              phone: s.phone,
              place: s.address ?? '',
              active: s.isActive,
              opening: s.openingBalance ?? '0',
              goods: s.purchasedAmount ?? '0',
              paid: s.paidAmount ?? '0',
              due: s.currentBalance ?? '0',
              creditLimit: s.creditLimit ?? null,
            }}
            printHref={reportPrint(slug, 'supplier', id, period.from, period.to)}
            statementHref={`${base}/print${queryOf(period.from, period.to)}`}
            ledgerHref={base}
          />
          <PeriodFilter />
          <Details slug={slug} businessId={businessId} kind="supplier" id={id} />
          <Lines
            kind="supplier"
            query={{
              ...ledger,
              data: ledger.data && {
                total: ledger.data.total,
                pageSize: ledger.data.pageSize,
                lines: ledger.data.items.map((e) => ({
                  id: e.id,
                  entryDate: e.entryDate,
                  amount: e.amount,
                  code: e.source.code,
                  kind: tk(e.kind),
                  by: e.createdBy.name,
                })),
              },
            }}
          />
        </>
      )}
    </Loading>
  );
}
