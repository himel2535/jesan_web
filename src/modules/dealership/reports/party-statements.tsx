'use client';

import {
  ArrowLeft,
  ChevronRight,
  CreditCard,
  FileText,
  MapPin,
  Package,
  Phone,
  Scale,
  Search,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState, type ReactNode } from 'react';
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
import {
  useCustomer,
  useInfiniteCustomers,
  useInfiniteSuppliers,
  useSupplier,
  useSupplierLedger,
} from '../master-data/api';
import { Money, StatusBadge, useNameOf } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { useCustomerLedger } from '../sales/api';
import { PrintLink } from '../sales/print/shared';
import { dateParam, useSetFilters } from '../sales/shared';
import { useDuesReport } from './api';
import { useBusinessDay } from './shared';
import { ReportPage, ReportTable, type ReportColumn } from './ui/report-ui';

type Kind = 'customer' | 'supplier';

interface Props {
  slug: string;
  businessId: string;
}

const CARD = 'rounded-card border border-border bg-surface';

/**
 * Customer and supplier reports: pick a name from the list (with what is owed beside it) and see
 * the whole account, then print it. The choice and the period live in the URL.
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

  return (
    <ReportPage icon={FileText} hue="blue" title={t('title')} subtitle={t('subtitle')}>
      {kind === undefined ? (
        <EmptyState icon={FileText} title={t('noAccess')} />
      ) : (
        <>
          {kinds.length > 1 ? (
            <div className="inline-flex gap-1 rounded-lg border border-border bg-surface p-1">
              {kinds.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={k === kind}
                  onClick={() => setFilters({ type: k, id: undefined })}
                  className={cn(
                    'min-h-10 rounded-md px-4 text-sm font-medium',
                    k === kind ? 'bg-primary text-primary-fg' : 'text-fg hover:bg-surface-muted',
                  )}
                >
                  {t(k)}
                </button>
              ))}
            </div>
          ) : null}
          <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
            <div className={cn(id && 'hidden lg:block')}>
              <PartyList
                key={kind}
                slug={slug}
                businessId={businessId}
                kind={kind}
                selected={id}
                onPick={(next) => setFilters({ type: kind, id: next })}
              />
            </div>
            <div className="min-w-0 space-y-4">
              {id ? (
                <>
                  <button
                    type="button"
                    onClick={() => setFilters({ id: undefined })}
                    className="inline-flex min-h-10 items-center gap-1 text-sm font-medium text-fg underline lg:hidden"
                  >
                    <ArrowLeft aria-hidden className="size-4" />
                    {t('backToList')}
                  </button>
                  {kind === 'customer' ? (
                    <CustomerReport key={id} slug={slug} businessId={businessId} id={id} />
                  ) : (
                    <SupplierReport key={id} slug={slug} businessId={businessId} id={id} />
                  )}
                </>
              ) : (
                <Overview slug={slug} businessId={businessId} kind={kind} />
              )}
            </div>
          </div>
        </>
      )}
    </ReportPage>
  );
}

/** "৳1,200 due" in red, an advance in green, or "settled". */
function DueText({ value, kind }: { value: string | undefined; kind: Kind }) {
  const t = useTranslations('dealership.reports.statements');
  const format = useFormat();
  if (value === undefined) return null;
  const advance = isNegativeMoney(value);
  const zero = compareMoney(value, '0') === 0;
  return (
    <span className="text-right">
      <span
        className={cn(
          'block text-sm font-semibold tabular-nums',
          zero ? 'text-fg-muted' : advance ? 'text-success' : 'text-danger',
        )}
      >
        {format.money(advance ? absoluteMoney(value) : value)}
      </span>
      <span className="block text-xs text-fg-muted">
        {zero ? t('settled') : advance ? t('advance') : t(`${kind}Due`)}
      </span>
    </span>
  );
}

function PartyList({
  slug,
  businessId,
  kind,
  selected,
  onPick,
}: Props & { kind: Kind; selected: string | undefined; onPick: (id: string) => void }) {
  const t = useTranslations('dealership.reports.statements');
  const searchId = useId();
  const nameOf = useNameOf();
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <section className={cn(CARD, 'overflow-hidden')} aria-label={t(`${kind}List`)}>
      <div className="border-b border-border p-3">
        <label htmlFor={searchId} className="mb-1.5 block text-sm font-medium text-fg">
          {t(`search.${kind}`)}
        </label>
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
          />
          <input
            id={searchId}
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className={cn(inputClass, 'w-full pl-9')}
          />
        </div>
      </div>
      {kind === 'customer' ? (
        <CustomerRows
          slug={slug}
          businessId={businessId}
          search={search}
          selected={selected}
          onPick={onPick}
          nameOf={nameOf}
        />
      ) : (
        <SupplierRows
          slug={slug}
          businessId={businessId}
          search={search}
          selected={selected}
          onPick={onPick}
          nameOf={nameOf}
        />
      )}
    </section>
  );
}

interface RowsProps extends Props {
  search: string;
  selected: string | undefined;
  onPick: (id: string) => void;
  nameOf: ReturnType<typeof useNameOf>;
}

function CustomerRows({ slug, businessId, search, ...rest }: RowsProps) {
  const query = useInfiniteCustomers(slug, businessId, {
    search: search || undefined,
    active: 'all',
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Rows
      kind="customer"
      query={query}
      items={items.map((c) => ({
        id: c.id,
        name: rest.nameOf(c),
        code: c.code,
        phone: c.phone,
        due: c.currentBalance,
        active: c.isActive,
      }))}
      {...rest}
    />
  );
}

function SupplierRows({ slug, businessId, search, ...rest }: RowsProps) {
  const query = useInfiniteSuppliers(slug, businessId, {
    search: search || undefined,
    active: 'all',
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Rows
      kind="supplier"
      query={query}
      items={items.map((s) => ({
        id: s.id,
        name: rest.nameOf(s),
        code: s.code,
        phone: s.phone,
        due: s.currentBalance,
        active: s.isActive,
      }))}
      {...rest}
    />
  );
}

function Rows({
  kind,
  query,
  items,
  selected,
  onPick,
}: {
  kind: Kind;
  query: {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
  };
  items: {
    id: string;
    name: string;
    code: string;
    phone: string | null;
    due: string | undefined;
    active: boolean;
  }[];
  selected: string | undefined;
  onPick: (id: string) => void;
}) {
  const t = useTranslations('dealership.reports.statements');
  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (items.length === 0) return <p className="p-4 text-sm text-fg-muted">{t('noResult')}</p>;
  return (
    <ul className="max-h-[32rem] divide-y divide-border overflow-y-auto">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            aria-current={item.id === selected ? 'true' : undefined}
            onClick={() => onPick(item.id)}
            className={cn(
              'flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-surface-muted',
              item.id === selected &&
                'bg-surface-muted shadow-[inset_3px_0_0_var(--color-primary)]',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-fg">{item.name}</span>
              <span className="block truncate text-xs text-fg-muted">
                {item.code}
                {item.phone ? ` · ${item.phone}` : ''}
                {item.active ? '' : ` · ${t('inactive')}`}
              </span>
            </span>
            <DueText value={item.due} kind={kind} />
            <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-muted" />
          </button>
        </li>
      ))}
      {query.hasNextPage ? (
        <li className="p-2 text-center">
          <button
            type="button"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
            className="min-h-10 rounded-lg px-4 text-sm font-medium text-fg underline disabled:opacity-60"
          >
            {t('more')}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

/** Before a name is picked: what all customers owe together, and what to do next. */
function Overview({ slug, businessId, kind }: Props & { kind: Kind }) {
  const t = useTranslations('dealership.reports.statements');
  return (
    <>
      {kind === 'customer' ? <DueTotals slug={slug} businessId={businessId} /> : null}
      <div className={cn(CARD, 'p-6')}>
        <EmptyState icon={FileText} title={t(`choose.${kind}`)} description={t('chooseHint')} />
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
  ledgerHref,
}: {
  kind: Kind;
  account: Account;
  printHref: string;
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
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <PrintLink
            href={printHref}
            label={t('print')}
            ariaLabel={t('printFor', { name: account.name })}
          />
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
        onChange={(e) => setFilters({ [key]: e.target.value || undefined })}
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
              onClick={() => setFilters({ from: preset.from, to: preset.to })}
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
      <PeriodFilter />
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
            printHref={`${base}/print${queryOf(period.from, period.to)}`}
            ledgerHref={base}
          />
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
            printHref={`${base}/print${queryOf(period.from, period.to)}`}
            ledgerHref={base}
          />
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
