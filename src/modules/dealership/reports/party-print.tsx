'use client';

import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  BookOpen,
  CalendarDays,
  Clock,
  History,
  MapPin,
  Package,
  Phone,
  Printer,
  Truck,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { useSession } from '@/core/auth/session-context';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney, sumMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { DocSignatures } from '@/core/ui/print-document';
import { useCustomer, useSupplier } from '../master-data/api';
import { useNameOf } from '../master-data/shared/display';
import type { SupplierLedgerPage } from '../master-data/types';
import { useIssuerLines } from '../sales/print/shared';
import { dateParam } from '../sales/shared';
import type { LedgerPage } from '../sales/types';
import { businessPath, useAllRows, usePeriodText } from '../statements/data';
import { linesOf, usePartyColumns, type PartyColumn } from './party-columns';
import { usePartyReport, type PartyKind, type PartyReport } from './party-data';
import { PrintTable, SheetState } from './print/sheet';
import { useBusinessDay } from './shared';

interface Props {
  slug: string;
  businessId: string;
}

const PANEL = 'rounded-xl border border-doc-border bg-doc-paper p-4';

function Heading({
  icon: Icon,
  id,
  children,
}: {
  icon: LucideIcon;
  id?: string;
  children: string;
}) {
  return (
    <h2 id={id} className="flex items-center gap-2 text-sm font-bold text-doc-accent">
      <Icon aria-hidden className="size-4 shrink-0" />
      {children}
    </h2>
  );
}

/** A titled card; a long table runs on to the next page, its head repeated. */
function Block({
  icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={cn(PANEL, 'space-y-3')} aria-labelledby={id}>
      <Heading icon={icon} id={id}>
        {title}
      </Heading>
      {children}
    </section>
  );
}

function Table<R extends object>({
  icon,
  title,
  rows,
  columns,
  rowKey,
  opening,
  footer,
}: {
  icon: LucideIcon;
  title: string;
  rows: readonly R[];
  columns: readonly PartyColumn<R>[];
  rowKey: (row: R) => string;
  opening?: readonly ReactNode[];
  footer?: readonly ReactNode[];
}) {
  return (
    <Block icon={icon} title={title}>
      <PrintTable
        tone="soft"
        label={title}
        columns={columns}
        rows={rows}
        rowKey={rowKey}
        opening={opening}
        footer={footer}
      />
    </Block>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  wide = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  /** A long value (a name) takes the whole row. */
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 items-start gap-2.5 border-b border-doc-border py-2',
        wide && 'lg:col-span-2 print:col-span-2',
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-doc-accent" />
      <dt className="shrink-0 text-doc-muted">{label}:</dt>
      <dd className="min-w-0 flex-1 text-right font-semibold break-words">{value}</dd>
    </div>
  );
}

function Highlight({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-doc-border bg-doc-paper text-doc-good">
        <Icon aria-hidden className="size-5" />
      </span>
      <p className="min-w-0">
        <span className="block text-xs text-doc-muted">{label}</span>
        <span className="block text-lg font-bold tabular-nums">{value}</span>
      </p>
    </div>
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

/** Everything on one customer or supplier, on screen as it comes out on paper. */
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
  const tp = useTranslations('print');
  const tk = useTranslations(
    kind === 'customer' ? 'dealership.sales.ledger' : 'dealership.purchases.ledger',
  );
  const format = useFormat();
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const periodText = usePeriodText();
  const issuer = useIssuerLines();
  const me = useSession();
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
    <div className="doc-scope">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={backHref}
          prefetch={false}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-fg underline"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {fromReports ? tr('back') : ts('back')}
        </Link>
        <Button onClick={() => window.print()}>
          <Printer aria-hidden className="size-4" />
          {tp('print')}
        </Button>
      </div>

      <article className="print-wide mx-auto w-full max-w-[80rem] space-y-3 text-doc-fg print:max-w-none">
        <header className="flex items-center gap-4 rounded-xl bg-linear-to-r from-doc-accent to-doc-accent-soft px-5 py-5 text-doc-accent-fg sm:px-7">
          <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-full border border-doc-accent-fg/30">
            {kind === 'customer' ? (
              <Users aria-hidden className="size-7" />
            ) : (
              <Truck aria-hidden className="size-7" />
            )}
          </span>
          <div className="min-w-0 border-l border-doc-accent-fg/30 pl-4">
            <h1 className="text-xl font-extrabold tracking-wide uppercase sm:text-2xl">{title}</h1>
            <p className="mt-1 text-sm">{period}</p>
          </div>
        </header>

        <div className={cn(PANEL, 'grid gap-6 md:grid-cols-2 print:grid-cols-2')} data-print-keep>
          <div className="space-y-4">
            <div className="space-y-1 border-b border-doc-border pb-3">
              <Heading icon={User}>{tr('from')}</Heading>
              {issuer.map((line, index) => (
                <p
                  key={`${index}-${line ?? ''}`}
                  className={cn('pl-6 text-sm', index === 0 ? 'font-bold' : 'text-doc-muted')}
                >
                  {line}
                </p>
              ))}
            </div>
            <div className="space-y-2">
              <Heading icon={History}>{ts('allTime')}</Heading>
              <dl className="space-y-1 pl-6 text-sm">
                {[
                  [ts('openingDue'), balance(record.openingBalance)],
                  [ts(`${kind}Paid`), money(c?.collectedAmount ?? s?.paidAmount)],
                  [
                    ts('creditLimit'),
                    record.creditLimit ? format.money(record.creditLimit) : ts('noLimit'),
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4">
                    <dt className="text-doc-muted">{label}:</dt>
                    <dd className="text-right font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <div className="space-y-4">
            <dl className="grid gap-x-6 text-sm lg:grid-cols-2 print:grid-cols-2">
              <Fact
                wide
                icon={User}
                label={ts(kind)}
                value={`${nameOf(record)} (${record.code})`}
              />
              <Fact icon={Phone} label={t('phone')} value={record.phone ?? '—'} />
              <Fact
                icon={MapPin}
                label={t('address')}
                value={[record.address, c?.area].filter(Boolean).join(', ') || '—'}
              />
              <Fact icon={CalendarDays} label={tr('period')} value={period} />
              <Fact icon={User} label={tr('printedBy')} value={me.user.name} />
              <Fact
                wide
                icon={Clock}
                label={tr('printedOn')}
                value={format.date(new Date(), { dateStyle: 'medium', timeStyle: 'short' })}
              />
            </dl>
            <div className="grid gap-4 rounded-xl bg-doc-good-soft p-4 sm:grid-cols-2 print:grid-cols-2">
              <Highlight
                icon={BadgeCheck}
                label={ts(`${kind}Goods`)}
                value={money(c?.deliveredAmount ?? s?.purchasedAmount)}
              />
              <Highlight
                icon={Wallet}
                label={ts(`${kind}Today`)}
                value={balance(record.currentBalance)}
              />
            </div>
          </div>
        </div>

        <Table
          icon={Package}
          title={t('products')}
          rows={report.products}
          columns={columns.products(report.products)}
          rowKey={(row) => row.product.id}
        />
        {pending ? (
          <Table
            icon={Clock}
            title={t('pending')}
            rows={pending}
            columns={columns.lines(pending, 'order')}
            rowKey={(row) => row.key}
          />
        ) : null}
        {orders ? (
          <Table
            icon={BarChart3}
            title={t('orders')}
            rows={orders}
            columns={columns.lines(orders, 'order')}
            rowKey={(row) => row.key}
          />
        ) : null}
        {deliveries ? (
          <Table
            icon={Truck}
            title={t('deliveries')}
            rows={deliveries}
            columns={columns.lines(deliveries, 'delivery')}
            rowKey={(row) => row.key}
          />
        ) : null}
        {purchases ? (
          <Table
            icon={Truck}
            title={t('purchases')}
            rows={purchases}
            columns={columns.lines(purchases, 'purchase')}
            rowKey={(row) => row.key}
          />
        ) : null}
        {collected ? (
          <Table
            icon={Wallet}
            title={t(kind === 'customer' ? 'collections' : 'payments')}
            rows={collected.items}
            columns={columns.payments}
            rowKey={(row) => row.id}
          />
        ) : null}
        {/* A short ledger moves to a new page with the signature lines, so they never stand alone. */}
        <div className="space-y-3" data-print-keep={entries.length <= 12 ? true : undefined}>
          <Table
            icon={BookOpen}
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
          <div className="hidden print:block print:[&>div]:pt-6">
            <DocSignatures
              left={tr('preparedBy')}
              middle={ts('partySignature')}
              right={tr('approvedBy')}
            />
          </div>
        </div>
      </article>
    </div>
  );
}
